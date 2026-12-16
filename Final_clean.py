
import json
import re

# 1. Load the first cleaned JSON file
input_file = "evrostos_cleaned_data.json"

with open(input_file, "r", encoding="utf-8") as file:
    website_data = json.load(file)


# 2. Define unwanted repeated website content
unwanted_blocks = [
    "Top Services",
    "Schedule a Demo",
    "Reach out now to discover the best care management tools to enhance patient care and efficiency while delivering quality care.",
]

mission_statement = (
    "We are committed to fostering a better way of life through our health "
    "services. Our mission is to provide dedicated support and care, ensuring "
    "every individual has the resources and guidance necessary for a healthier, "
    "more fulfilled existence."
)


# 3. Function to clean text
def clean_text(text, page_title):

    # Remove extra spaces
    text = re.sub(r"\s+", " ", text).strip()

    # Remove exact unwanted blocks
    if text in unwanted_blocks:
        return ""

    # Remove repeated mission statement from pages
    # Keep it on the About page
    if text == mission_statement and "about" not in page_title.lower():
        return ""

    # Remove promotional phone number from non-contact pages
    if text == "+1 (737) 209-3330":
        if "contact" not in page_title.lower():
            return ""

    return text


# 4. Process every page
final_data = []

total_blocks_before = 0
total_blocks_after = 0

for page in website_data:

    title = page.get("title", "")

    # Split content into blocks
    content_blocks = page.get("content", "").split("\n\n")

    cleaned_blocks = []
    seen_blocks = set()

    for block in content_blocks:

        total_blocks_before += 1

        cleaned_block = clean_text(block, title)

        # Skip empty blocks
        if not cleaned_block:
            continue

        # Remove duplicate blocks within this page
        if cleaned_block in seen_blocks:
            continue

        seen_blocks.add(cleaned_block)
        cleaned_blocks.append(cleaned_block)

    total_blocks_after += len(cleaned_blocks)

    # Join cleaned blocks
    cleaned_content = "\n\n".join(cleaned_blocks)

    # Preserve original page information
    final_page = {
        "url": page.get("url", ""),
        "title": title,
        "description": page.get("description", ""),
        "content": cleaned_content
    }

    final_data.append(final_page)


# 5. Save final cleaned data
output_file = "evrostos_final_cleaned_data.json"

with open(output_file, "w", encoding="utf-8") as file:
    json.dump(final_data, file, indent=4, ensure_ascii=False)


# 6. Display results
print("Second cleaning completed successfully!")

print("Total pages:", len(final_data))
print("Blocks before cleaning:", total_blocks_before)
print("Blocks after cleaning:", total_blocks_after)
print("Blocks removed:", total_blocks_before - total_blocks_after)

print("Final file saved as:", output_file)
