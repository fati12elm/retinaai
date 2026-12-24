"""Local CPU smoke benchmark on archived samples only."""
import resource
import statistics
import sys
import time

from src.data import SAMPLES, TASKS
from src.engine import decode, prepare, predict, explain


def main():
    times, maps = [], []
    for p in SAMPLES:
        _, x = prepare(decode(p.read_bytes()), archived=True)
        _, targets, seconds = predict(x)
        times.append(seconds * 1000)
        start = time.perf_counter()
        for task, target in zip(TASKS, targets):
            explain(task, x, target)
        maps.append((time.perf_counter() - start) * 1000)
    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    print(f"{len(times)} samples, median dual CPU forward {statistics.median(times):.2f} ms, "
          f"median dual Grad-CAM {statistics.median(maps):.2f} ms, "
          f"peak RSS {rss/(1024**2 if sys.platform == 'darwin' else 1024):.1f} MiB")


if __name__ == "__main__":
    main()
