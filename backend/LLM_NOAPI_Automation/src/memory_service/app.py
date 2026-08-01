from flask import Flask, request, jsonify
from rag_core import InfiniteMemory
import os

app = Flask(__name__)
memory = None

def get_memory():
    global memory
    if memory is None:
        try:
            memory = InfiniteMemory()
        except Exception as e:
            print(f"Error initializing memory: {e}")
            return None
    return memory

@app.route('/retrieve', methods=['POST'])
def retrieve():
    mem = get_memory()
    if not mem:
        return jsonify({"error": "Memory service not initialized"}), 500

    data = request.json
    query = data.get('query')
    if not query:
        return jsonify({"error": "No query provided"}), 400
    
    try:
        context = mem.get_context(query)
        return jsonify({"context": context})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/store', methods=['POST'])
def store():
    mem = get_memory()
    if not mem:
        return jsonify({"error": "Memory service not initialized"}), 500

    data = request.json
    query = data.get('query')
    response = data.get('response')
    
    if not query or not response:
        return jsonify({"error": "Missing query or response"}), 400
        
    try:
        mem.save_interaction(query, response)
        return jsonify({"status": "stored"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/health', methods=['GET'])
def health():
    mem = get_memory()
    return jsonify({
        "status": "ok" if mem else "error",
        "collection_count": mem.collection.count() if mem else 0
    })

if __name__ == '__main__':
    import sys
    # Initialize on startup
    get_memory()
    
    # Use waitress on Windows to avoid Flask dev server OSError 6
    try:
        from waitress import serve
        print(f"Memory Service running on http://localhost:6548 (waitress)")
        serve(app, host='0.0.0.0', port=6548)
    except ImportError:
        print("waitress not installed, falling back to Flask dev server...")
        # Suppress Flask banner to avoid Windows terminal crash
        import logging
        log = logging.getLogger('werkzeug')
        log.setLevel(logging.ERROR)
        import os
        os.environ['FLASK_ENV'] = 'production'
        app.run(port=6548, use_reloader=False)
