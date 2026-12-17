"""Layout for the commit landscape. Coordinates are in the 1600 x 900 camera plane."""

from math import cos, pi, sin, sqrt

# The largest seven repositories and the combined remainder follow createGitPlots order.
SITES = (
    (569, 488),
    (1020, 592),
    (1022, 335),
    (1322, 466),
    (267, 661),
    (695, 270),
    (212, 393),
    (1206, 679),
)


def coast():
    ring = []
    for i in range(192):
        a = 2 * pi * i / 192
        r = 1 + 0.054 * sin(3 * a + 0.9) + 0.048 * cos(5 * a - 0.6) + 0.022 * sin(9 * a + 1)
        ring.append(
            (800 + 682 * r * cos(a) + 40 * sin(2 * a), 500 + 265 * r * sin(a) - 28 * cos(a))
        )
    return ring


def area(ring):
    return abs(sum(x * b - a * y for (x, y), (a, b) in zip(ring, ring[1:] + ring[:1]))) / 2


def cell(coastline, sites, weights, i):
    """Clip to the half-planes of a power diagram, the weighted form of Voronoi."""
    x, y = sites[i]
    polygon = coastline
    for j, (u, v) in enumerate(sites):
        if j == i or not polygon:
            continue
        dx, dy = 2 * (u - x), 2 * (v - y)
        c = u * u + v * v - x * x - y * y + weights[i] - weights[j]
        result = []
        a, b = polygon[-1]
        prev = a * dx + b * dy - c
        for h, k in polygon:
            cur = h * dx + k * dy - c
            if (cur <= 0) != (prev <= 0):
                t = prev / (prev - cur)
                result.append((a + (h - a) * t, b + (k - b) * t))
            if cur <= 0:
                result.append((h, k))
            a, b, prev = h, k, cur
        polygon = result
    return polygon


def inset_points(poly, interval, margin=6.2):
    # Tilt the triangular lattice. Inset every edge by the dot radius plus a clear gutter.
    a, b = cos(0.18), sin(0.18)
    ring = [(a * x - b * y, b * x + a * y) for x, y in poly]
    edges = list(zip(ring, ring[1:] + ring[:1]))
    y0 = min(y for _, y in ring)
    y1 = max(y for _, y in ring)
    rows = int((y1 - y0) / (interval * sqrt(0.75))) + 1
    for j in range(rows):
        y = (y0 + y1) / 2 + (j - (rows - 1) / 2) * interval * sqrt(0.75)
        crosses, near = [], []
        for (u, v), (x, k) in edges:
            if (v > y) != (k > y):
                crosses.append(u + (y - v) * (x - u) / (k - v))
            if min(v, k) - margin <= y <= max(v, k) + margin:
                near.append((u, v, x - u, k - v, max(1e-8, (x - u) ** 2 + (k - v) ** 2)))
        crosses.sort()
        for left, right in zip(crosses[::2], crosses[1::2]):
            x = (int(left / interval) + (j % 2) * 0.5) * interval
            while x <= right:
                if x >= left:
                    for u, v, dx, dy, length2 in near:
                        t = min(1, max(0, ((x - u) * dx + (y - v) * dy) / length2))
                        if (x - u - dx * t) ** 2 + (y - v - dy * t) ** 2 < margin**2:
                            break
                    else:
                        yield (a * x + b * y, a * y - b * x)
                x += interval


def pack(poly, count):
    # Keep the lattice as open as possible without dropping a single commit.
    if count == 1:
        cx, cy = [sum(axis) / len(poly) for axis in zip(*poly)]
        return [
            min(inset_points(poly, 6, margin=2), key=lambda p: (p[0] - cx) ** 2 + (p[1] - cy) ** 2)
        ]
    lo, hi, points = 1.5, 68, []
    for _ in range(14):
        pitch = (lo + hi) / 2
        options = list(inset_points(poly, pitch))
        if len(options) >= count:
            lo, points = pitch, options
        else:
            hi = pitch
    if not points:
        raise ValueError(f"Cannot fit {count} dots inside the cell at the minimum pitch.")
    return [points[int((i + 0.5) * len(points) / count)] for i in range(count)]


def landscape(counts):
    """Counts are honest dot counts, possibly grouped on large histories."""
    if not 1 <= len(counts) <= len(SITES) or min(counts) < 1:
        raise ValueError("Expected one to eight positive groups")
    sites = SITES[: len(counts)]
    # A small perimeter allowance keeps the dot spacing consistent in the tiny cells.
    coastline = coast()
    target = [max(20, n + 2.2 * sqrt(n)) for n in counts]
    target = [area(coastline) * n / sum(target) for n in target]
    weights = [0.0] * len(counts)
    for _ in range(10):
        for i in range(1, len(counts)):
            lo, hi = -2e6, 2e6
            for _ in range(21):
                weights[i] = (lo + hi) / 2
                if area(cell(coastline, sites, weights, i)) > target[i]:
                    hi = weights[i]
                else:
                    lo = weights[i]
        polygons = [cell(coastline, sites, weights, i) for i in range(len(counts))]
        if max(abs(area(p) / t - 1) for p, t in zip(polygons, target)) < 0.0005:
            break

    def coords(points):
        return [[round(x, 3), round(y, 3)] for x, y in points]

    return dict(
        coast=coords(coastline),
        cells=[dict(ring=coords(p), points=coords(pack(p, n))) for p, n in zip(polygons, counts)],
    )
