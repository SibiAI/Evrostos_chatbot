import numpy as np
import json
from sentence_transformers import SentenceTransformer

# STEP 1: Load embeddings
embeddings = np.load("evrostos_embeddings.npy")

# STEP 2: Load metadata
with open("evrostos_embedding_metadata.json", "r", encoding="utf-8") as file:
    metadata = json.load(file)

# STEP 3: Load embedding model
model = SentenceTransformer(
    "BAAI/bge-small-en-v1.5",
    device="cpu"
)

# STEP 4: Ask a question
query = "What healthcare services does Evrostos provide?"

# STEP 5: Convert question into embedding
query_embedding = model.encode(
    [query],
    normalize_embeddings=True
)

# STEP 6: Calculate cosine similarity
similarity_scores = np.dot(
    embeddings,
    query_embedding[0]
)

# STEP 7: Get top 5 matching chunks
top_indices = np.argsort(similarity_scores)[::-1][:5]

# STEP 8: Display results
print("\nUser Question:", query)

for index in top_indices:
    print("\nSimilarity Score:", round(float(similarity_scores[index]), 4))
    print("Page:", metadata[index]["page_title"])
    print("Content:", metadata[index]["content"])
    print("Source:", metadata[index]["source_url"])