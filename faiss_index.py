import json
from pathlib import Path

import faiss
import numpy as np

PROJECT_FOLDER = Path(__file__).resolve().parent
#Load the saved embeddings
embeddings=np.load(PROJECT_FOLDER / "embeddings" / "evrostos_embeddings.npy")
print("Embeddings Loaded",embeddings.shape)
#Convert embeddings to float
embeddings=embeddings.astype("float32")
print(embeddings.dtype)
#get embeddings dimensions
dimensions=embeddings.shape[1]
print(dimensions)
#Create FAISS index
index=faiss.IndexFlatIP(dimensions)
#add embeddings to Faiss
index.add(embeddings)
print("Total vectors stored:", index.ntotal)
# STEP 6: Save FAISS index
faiss.write_index(
    index,
    str(PROJECT_FOLDER / "embeddings" / "evrostos_faiss.index")
)

print("FAISS index saved successfully!")

# STEP 7: Check metadata
with open(
    PROJECT_FOLDER / "data" / "evrostos_embedding_metadata.json",
    "r",
    encoding="utf-8",
) as file:
    metadata = json.load(file)

print("Total metadata records:", len(metadata))

print("\nFAISS index creation completed!")
