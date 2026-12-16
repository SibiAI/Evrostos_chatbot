
import requests

website = "https://evrostoshealth.com"

urls = [
    website + "/robots.txt",
    website + "/sitemap.xml",
    website + "/wp-sitemap.xml",
    website + "/sitemap"
]

for url in urls:
    print("\nChecking:", url)

    try:
        response = requests.get(url, timeout=20)

        print("Status code:", response.status_code)
        print("Content type:", response.headers.get("Content-Type"))
        print("Final URL:", response.url)
        print("First 300 characters:")
        print(response.text[:300])

    except requests.RequestException as error:
        print("Error:", error)
