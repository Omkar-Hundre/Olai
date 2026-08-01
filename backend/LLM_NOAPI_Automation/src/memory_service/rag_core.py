import os
import chromadb
import uuid
import time
from llama_cpp import Llama
from sentence_transformers import SentenceTransformer

MODEL_PATH = os.path.join(os.path.dirname(__file__), "models", "Llama-3.2-3B-Instruct-Q4_K_M.gguf")
DB_PATH = os.path.join(os.path.dirname(__file__), "memory_vault")

class InfiniteMemory:
    def __init__(self):
        print("Initializing Infinite Memory v2...")
        # Load Llama 3.2 3B
        if os.path.exists(MODEL_PATH):
            print("Loading Llama Model...")
            self.llm = Llama(
                model_path=MODEL_PATH,
                n_ctx=2048,
                n_gpu_layers=-1, # Use all available GPU layers
                verbose=False
            )
        else:
            print("Llama model not found. RAG keyword extraction will be disabled.")
            self.llm = None

        # Load Embedding Model
        print("Loading Embedding Model...")
        self.embed_model = SentenceTransformer('all-MiniLM-L6-v2')

        # Setup ChromaDB
        print("Setting up ChromaDB...")
        self.client = chromadb.PersistentClient(path=DB_PATH)
        self.collection = self.client.get_or_create_collection(name="user_history")
        print("Infinite Memory Ready.")

    def _get_embedding(self, text):
        return self.embed_model.encode([text])[0].tolist()

    def _extract_queries(self, query):
        """Generates 3 search query variations for better retrieval."""
        if not self.llm:
            return [query]

        prompt = f"<|start_header_id|>system<|end_header_id|>\nGenerate 3 short, distinct search phrases (in English) that would help find past information related to the user's query. Output ONLY the 3 phrases separated by newlines.<|eot_id|><|start_header_id|>user<|end_header_id|>\n{query}<|eot_id|><|start_header_id|>assistant<|end_header_id|>\n"
        output = self.llm(prompt, max_tokens=100, stop=["<|eot_id|>"], echo=False)
        raw_output = output['choices'][0]['text'].strip()
        
        queries = [q.strip() for q in raw_output.split('\n') if q.strip()]
        # Fallback to original if LLM output is weird
        if not queries:
            queries = [query]
        
        print(f"DEBUG: Search variations: {queries}")
        return queries[:3]

    def get_context(self, query):
        search_phrases = self._extract_queries(query)
        
        all_results = []
        seen_docs = set()

        for phrase in search_phrases:
            results = self.collection.query(
                query_embeddings=[self._get_embedding(phrase)],
                n_results=5, # Increased from 2
                include=['documents', 'distances', 'metadatas']
            )

            if results and results['documents'] and results['distances']:
                for doc, dist, meta in zip(results['documents'][0], results['distances'][0], results['metadatas'][0]):
                    # Check distance threshold
                    if dist < 1.2: # Slightly looser for phrases
                        if doc not in seen_docs:
                            all_results.append({
                                'content': doc,
                                'distance': dist,
                                'timestamp': meta.get('timestamp', 0)
                            })
                            seen_docs.add(doc)

        if not all_results:
            return ""

        # Sort by Recency (Newest first)
        all_results.sort(key=lambda x: (x['timestamp']), reverse=True)

        # Top 10 most relevant/recent (Increased from 3)
        final_docs = [r['content'] for r in all_results[:10]]
        return "\n\n---\n\n".join(final_docs)

    def save_interaction(self, query, response):
        full_text = f"User: {query}\nAssistant: {response}"
        
        # Smart Chunking for "Big Brain"
        # If the interaction is large, we split it into overlapping chunks
        CHUNK_SIZE = 1200
        CHUNK_OVERLAP = 200
        
        if len(full_text) > CHUNK_SIZE:
            print(f"[Memory] Large interaction detected ({len(full_text)} chars). Chunking...")
            chunks = []
            for i in range(0, len(full_text), CHUNK_SIZE - CHUNK_OVERLAP):
                chunk = full_text[i:i + CHUNK_SIZE]
                if len(chunk) > 100: # Don't save tiny slivers
                    chunks.append(chunk)
            
            for chunk in chunks:
                self._add_to_collection(query, chunk)
        else:
            self._add_to_collection(query, full_text)

    def _add_to_collection(self, query, text):
        doc_id = str(uuid.uuid4())
        timestamp = time.time()
        embedding = self._get_embedding(query)

        self.collection.add(
            documents=[text],
            embeddings=[embedding],
            metadatas=[{"timestamp": timestamp, "query": query[:100]}],
            ids=[doc_id]
        )
        print(f"Saved entry: {doc_id} (t={timestamp}, size={len(text)})")

