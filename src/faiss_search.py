import faiss
import json
from sentence_transformers import SentenceTransformer
#Load the embedding model
model=SentenceTransformer("BAAI/bge-small-en-v1.5")
#step 2 read the faiss index
index = faiss.read_index("embeddings/evrostos_faiss.index")
#step3 Load the metadata
with open("data/evrostos_embedding_metadata.json", "r", encoding="utf-8") as file:
    metadata = json.load(file)
#step4 take a question from user
query=input("Ask a question about Evrostos:")
#step5: Convert the quetion into an embedding
query_embedding = model.encode(
    [f"Represent this question for searching relevant passages: {query}"],
    normalize_embeddings=True,
    convert_to_numpy=True,
)
# STEP 6: Convert embedding to float32
query_embedding = query_embedding.astype("float32")

# STEP 7: Search FAISS for the top 5 results
scores, indices = index.search(query_embedding, 5)

# STEP 8: Display the results
print("\nMost relevant information:\n")

for score, idx in zip(scores[0], indices[0]):

    if idx == -1:
        continue

    print("Similarity Score:", round(float(score), 4))
    print("Page Title:", metadata[idx]["page_title"])
    print("Source URL:", metadata[idx]["source_url"])
    print("Content:", metadata[idx]["content"])
    print("-" * 60)
