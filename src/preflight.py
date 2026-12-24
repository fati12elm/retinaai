"""Fail before listening if the mounted runtime bundle is incomplete."""
from src.data import DIR, SAMPLES, TASKS, report
from src.engine import decode, prepare, predict, explain


def main():
    for n, name in [(5, "models_comparison"), (6, "final_comparison"),
                    (7, "validation_test_comparison"), (8, "all_test_gradcam_results"),
                    (9, "robustness_metrics")]:
        if report(n, name).empty or not any((DIR[n] / "figures").glob("*.png")):
            raise RuntimeError(f"Missing resources for {name}")
    _, x = prepare(decode(SAMPLES[1].read_bytes()), True)
    _, classes, _ = predict(x)
    for task, target in zip(TASKS, classes):
        explain(task, x, target)
    print("RetinaAI CPU ready")


if __name__ == "__main__":
    main()
