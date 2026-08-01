import requests
import time

def test_endpoints():
    base_url = "http://localhost:6548"
    
    # Store interaction
    print("Testing /store endpoint...")
    response = requests.post(f"{base_url}/store", json={
        "query": "What is the capital of France?",
        "response": "The capital of France is Paris."
    })
    print(f"Store status: {response.status_code}")
    print(f"Store response: {response.json()}")

    # Retrieve context
    print("\nTesting /retrieve endpoint...")
    response = requests.post(f"{base_url}/retrieve", json={
        "query": "capital of France"
    })
    print(f"Retrieve status: {response.status_code}")
    print(f"Retrieve response: {response.json()}")

if __name__ == "__main__":
    test_endpoints()
