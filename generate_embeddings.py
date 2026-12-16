import json
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

PROJECT_FOLDER = Path(__file__).resolve().parent

# STEP 1: Load website chunks
with open(PROJECT_FOLDER / "data" / "evrostos_chunks.json", "r", encoding="utf-8") as file:
    chunks = json.load(file)

print("Total chunks loaded:", len(chunks))


# STEP 2: Load embedding model
print("Loading embedding model...")

model = SentenceTransformer(
    "BAAI/bge-small-en-v1.5",
    device="cpu"
)

print("Model loaded successfully!")


# STEP 3: Extract text from chunks
texts = [chunk["content"] for chunk in chunks]


# STEP 4: Generate embeddings
embeddings = model.encode(
    texts,
    batch_size=8,  # Replace with your best tested batch size
    show_progress_bar=True,
    normalize_embeddings=True,
    convert_to_numpy=True
)


# STEP 5: Save embeddings
np.save(PROJECT_FOLDER / "embeddings" / "evrostos_embeddings.npy", embeddings)


# STEP 6: Save metadata
with open(PROJECT_FOLDER / "data" / "evrostos_embedding_metadata.json", "w", encoding="utf-8") as file:
    json.dump(chunks, file, indent=4, ensure_ascii=False)


# STEP 7: Display results
print("\nEmbedding generation completed!")
print("Total chunks:", len(chunks))
print("Embedding shape:", embeddings.shape)
print("Embedding dimensions:", embeddings.shape[1])