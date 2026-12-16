
import json
import re


# STEP 1: File names
input_file = "evrostos_website_data.json"
output_file = "evrostos_cleaned_data.json"


# STEP 2: Website text that we don't need in chatbot knowledge
unwanted_text = {
    "home",
    "about",
    "contact us",
    "schedule a demo",
    "schedule a 1:1 meeting",
    "learn more",
    "read more",
    "submit now",
    "get started now",
    "useful links",
    "news & blog",
    "contact information",
    "menu"
}


# STEP 3: Function to clean individual text
def clean_text(text):

    if not isinstance(text, str):
        return ""

    # Remove extra spaces and newlines
    text = re.sub(r"\s+", " ", text)

    # Remove spaces from beginning and end
    text = text.strip()

    return text


# STEP 4: Function to remove duplicate and unwanted text
def filter_text(text_list):

    cleaned_items = []
    seen = set()

    for item in text_list:

        item = clean_text(item)

        if not item:
            continue

        # Remove unwanted website labels
        if item.lower() in unwanted_text:
            continue

        # Remove copyright information
        if "© copyright" in item.lower():
            continue

        # Avoid duplicate paragraphs/headings
        normalized_item = item.lower()

        if normalized_item not in seen:
            cleaned_items.append(item)
            seen.add(normalized_item)

    return cleaned_items


# STEP 5: Read the original JSON file
with open(input_file, "r", encoding="utf-8") as file:
    website_data = json.load(file)


# STEP 6: Create a new list for cleaned website data
cleaned_data = []


# STEP 7: Process every website page
for page in website_data:

    title = clean_text(page.get("title", ""))
    description = clean_text(page.get("description", ""))

    headings = page.get("headings", [])
    paragraphs = page.get("paragraphs", [])

    # Make sure headings and paragraphs are lists
    if not isinstance(headings, list):
        headings = []

    if not isinstance(paragraphs, list):
        paragraphs = []

    # Clean headings and paragraphs separately
    clean_headings = filter_text(headings)
    clean_paragraphs = filter_text(paragraphs)

    # Combine headings and paragraphs
    content_parts = []

    for heading in clean_headings:
        content_parts.append(heading)

    for paragraph in clean_paragraphs:
        content_parts.append(paragraph)

    # Create final content
    final_content = "\n\n".join(content_parts)

    # Create a cleaned page object
    cleaned_page = {
        "url": page.get("url", ""),
        "title": title,
        "description": description,
        "content": final_content
    }

    cleaned_data.append(cleaned_page)


# STEP 8: Save cleaned data into a new JSON file
with open(output_file, "w", encoding="utf-8") as file:
    json.dump(cleaned_data, file, indent=4, ensure_ascii=False)


# STEP 9: Display cleaning summary
print("Website data cleaning completed!")

print("Total pages processed:", len(website_data))
print("Total cleaned pages:", len(cleaned_data))

print("Original file:", input_file)
print("Cleaned file:", output_file)
