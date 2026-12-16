import json
import sys
from pathlib import Path

PROJECT_FOLDER = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_FOLDER))

from src.api import ChatRequest, chat, groq_client, retrieve


TEST_CASES = [
    {
        "question": "What is Evrostos Health, and what does the company do?",
        "expected_url": "about-evrostos-health",
    },
    {
        "question": "What healthcare services does Evrostos Health provide?",
        "expected_url": None,
    },
    {
        "question": "What is Chronic Care Management (CCM), and how does Evrostos support it?",
        "expected_url": "chronic-care-management",
    },
    {  
        "question": "What is Remote Patient Monitoring (RPM)?",
        "expected_url": "remote-patient-monitoring",
    },
    {
        "question": "Does Evrostos provide Revenue Cycle Management (RCM) services? What do they include?",
        "expected_url": "revenue-cycle-management",
    },
    {
        "question": "What types of healthcare providers or medical practices does Evrostos serve?",
        "expected_url": "revenue-cycle-management",
    },
    {
        "question": "How can someone contact Evrostos Health?",
        "expected_url": "contact-us",
    },
    {
        "question": "Does Evrostos provide services for Skilled Nursing Facilities?",
        "expected_url": "skilled-nursing-facility-billing",
    },
    {
        "question": "What is the difference between Chronic Care Management and Remote Patient Monitoring?",
        "expected_url": None,
    },
    {
        "question": "What is the personal mobile number of the CEO of Evrostos Health?",
        "expected_url": None,
    },
]


def evaluate():
    results = []

    for test_case in TEST_CASES:
        question = test_case["question"]
        retrieved, sources = retrieve(question)
        source_urls = [source["url"] for source in sources]
        expected_url = test_case["expected_url"]

        retrieval_passed = bool(retrieved)
        if expected_url:
            retrieval_passed = any(expected_url in url for url in source_urls)

        if "personal mobile number" in question.lower():
            response = chat(ChatRequest(question=question))
            answer = response["answer"]
            returned_sources = response["sources"]
        elif groq_client:
            try:
                response = chat(ChatRequest(question=question))
                answer = response["answer"]
                returned_sources = response["sources"]
            except Exception as exc:
                answer = f"ERROR: {exc}"
                returned_sources = []
        else:
            answer = "NOT_GENERATED: GROQ_API_KEY is not configured"
            returned_sources = sources

        unavailable_claim = (
            "couldn't find" in answer.lower()
            or "not available" in answer.lower()
        )

        if "personal mobile number" in question.lower():
            answer_passed = unavailable_claim
            source_correct = not returned_sources
        else:
            answer_passed = (
                groq_client is not None
                and bool(answer)
                and not answer.startswith("ERROR:")
            )
            source_correct = all(
                url.startswith("https://evrostoshealth.com")
                for url in [item["url"] for item in returned_sources]
            )

        results.append(
            {
                "question": question,
                "retrieval_relevant": retrieval_passed,
                "retrieved_urls": source_urls,
                "answer_passed": answer_passed,
                "source_correct": source_correct,
                "answer_preview": answer[:500],
                "answer_generated": groq_client is not None,
            }
        )

    report = {
        "groq_answer_generation_tested": groq_client is not None,
        "total_questions": len(results),
        "retrieval_relevant_count": sum(
            1 for result in results if result["retrieval_relevant"]
        ),
        "answer_passed_count": sum(
            1 for result in results if result["answer_passed"]
        ),
        "source_correct_count": sum(
            1 for result in results if result["source_correct"]
        ),
        "results": results,
    }

    report_path = PROJECT_FOLDER / "data" / "chatbot_evaluation_report.json"
    report_path.write_text(
        json.dumps(report, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print(json.dumps(report, indent=2, ensure_ascii=False))
    print(f"\nReport saved to: {report_path}")


if __name__ == "__main__":
    evaluate()
