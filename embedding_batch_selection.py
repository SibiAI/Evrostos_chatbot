
import json
import time

from sentence_transformers import SentenceTransformer

# STEP 1: Load website chunks

with open("evrostos_chunks.json", "r", encoding="utf-8") as file:
    chunks = json.load(file)

# STEP 2: Extract text

texts = [chunk["content"] for chunk in chunks]

print("Total chunks:", len(texts))


# STEP 3: Load embedding model

print("Loading embedding model...")

model = SentenceTransformer(
    "BAAI/bge-small-en-v1.5",
    device="cpu"
)

print("Model loaded successfully!")


# STEP 4: Test different batch sizes

batch_sizes = [8, 16, 32]

for batch in batch_sizes:

    start_time = time.time()

    embeddings = model.encode(
        texts,
        batch_size=batch,
        show_progress_bar=False,
        normalize_embeddings=True,
        convert_to_numpy=True
    )

    end_time = time.time()

    print("\nBatch size:", batch)
    print("Time taken:", round(end_time - start_time, 2), "seconds")
    print("Embedding shape:", embeddings.shape)

print("\nBatch size testing completed!")
