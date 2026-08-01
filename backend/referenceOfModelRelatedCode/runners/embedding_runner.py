import sys
import json
import os
from sentence_transformers import SentenceTransformer

# OLAI Embedding Runner v1
# Returns text embeddings for a given input string or list of strings.

def run():
    # Read input from stdin
    try:
        input_data = json.load(sys.stdin)
    except Exception as e:
        print(json.dumps({"success": False, "error": f"Failed to parse stdin: {str(e)}"}))
        return

    model_path = input_data.get("model_path")
    texts = input_data.get("texts", [])
    
    if not texts:
        print(json.dumps({"success": True, "embeddings": []}))
        return

    if not isinstance(texts, list):
        texts = [texts]

    try:
        # Load model (sentence-transformers handles local dir caching)
        model = SentenceTransformer(model_path)
        
        # Generate embeddings
        embeddings = model.encode(texts)
        
        # Convert to list for JSON serialization
        embeddings_list = embeddings.tolist()
        
        print(json.dumps({
            "success": True, 
            "embeddings": embeddings_list,
            "dimensions": len(embeddings_list[0]) if embeddings_list else 0
        }))
        
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))

if __name__ == "__main__":
    run()
