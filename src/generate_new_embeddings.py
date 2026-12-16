
import json
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

PROJECT_FOLDER = Path(__file__).resolve().parent.parent

# STEP 1: Load the embedding model
model = SentenceTransformer("BAAI/bge-small-en-v1.5")

# STEP 2: Load the new chunks
with open(PROJECT_FOLDER / "data" / "evrostos_chunks.json", "r", encoding="utf-8") as file:
    chunks = json.load(file)

# STEP 3: Extract text from chunks
texts = [chunk["content"] for chunk in chunks]

# STEP 4: Generate embeddings
embeddings = model.encode(
    texts,
    batch_size=8,
    show_progress_bar=True,
    normalize_embeddings=True,
    convert_to_numpy=True
)
# Validate embeddings
assert len(embeddings) == len(chunks), "Embedding and chunk count mismatch"
assert embeddings.shape[1] == 384, "Unexpected embedding dimensions"
assert np.isfinite(embeddings).all(), "Invalid values found in embeddings"

print("Embedding validation passed!")

# STEP 5: Convert to float32
embeddings = embeddings.astype(np.float32)

# STEP 6: Save embeddings
np.save(PROJECT_FOLDER / "embeddings" / "evrostos_embeddings.npy", embeddings)

# STEP 7: Save metadata
with open(PROJECT_FOLDER / "data" / "evrostos_embedding_metadata.json", "w", encoding="utf-8") as file:
    json.dump(chunks, file, indent=4, ensure_ascii=False)

# STEP 8: Display results
print("\nNew embeddings generated successfully!")
print("Number of chunks:", len(chunks))
print("Embedding shape:", embeddings.shape)
print("Data type:", embeddings.dtype)
print("Metadata records:", len(chunks))
