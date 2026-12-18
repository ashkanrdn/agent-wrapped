"""Build the allowlisted public chart data. Identifiers stay on the input side."""

import json
import math
import random
import re
import subprocess
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path

from collect import Session, git_facts, instant, project, scan
from packing import landscape


def species(s):
    if math.log1p(s.tools + 2 * s.turns + 3 * len(s.files) + 4 * s.birds) < 2.5:
        return "quick"
    if s.birds >= 2:
        return "orchestration"
    if s.turns >= 6 and s.tools < 8 * s.turns:
        return "conversation"
    if s.span > 2 and s.tools / s.span < 15:
        return "slow-burn"
    return "build"


def pulls(rows, year, zone):
    months = [0] * 12
    merged = 0
    seen = set()
    if not isinstance(rows, list):
        raise ValueError("Expected an array of pull requests")
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Invalid pull request row")
        date = instant(row.get("createdAt"), zone)
        if not date:
            raise ValueError("Every pull request needs an ISO createdAt value")
        if date.year != year:
            continue
        key = (row.get("repository"), row.get("number"))
        if key[1] and key in seen:
            continue
        seen.add(key)
        months[date.month - 1] += 1
        merge = instant(row.get("mergedAt"), zone)
        merged += int(bool(merge and date <= merge and merge.year == year))
    return dict(months=months, opened=sum(months), merged=merged)


def github(repos, year, zone):
    rows = []
    for repo in sorted(set(repos)):
        if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo):
            raise ValueError("Use --github OWNER/REPOSITORY")
        # Scope to my PRs in each named repository. Never infer remote names from logs.
        result = subprocess.run(
            [
                "gh",
                "pr",
                "list",
                "--repo",
                repo,
                "--state",
                "all",
                "--author",
                "@me",
                "--search",
                f"created:{year - 1}-12-31..{year + 1}-01-01",
                "--limit",
                "1000",
                "--json",
                "number,createdAt,mergedAt",
            ],
            check=True,
            capture_output=True,
            timeout=120,
        )
        batch = json.loads(result.stdout)
        if len(batch) >= 1000:
            raise ValueError("GitHub result limit reached. Supply a complete --prs file.")
        rows.extend(dict(row, repository=repo) for row in batch)
    return pulls(rows, year, zone)


def demo(year, zone):
    """A generated history. No fixtures from an actual account."""
    rng = random.Random(13)
    start = datetime(year, 1, 1, tzinfo=zone)
    labels = ["Meridian", "Orchard", "Transit", "Lantern", "Folio", "Copper", "Mosaic", "Loom"]
    roots = tuple(Path("/") / name for name in labels)
    sessions = []
    models = [
        "gpt-5",
        "gpt-5-mini",
        "gpt-4.1",
        "o3",
        "claude-sonnet-4",
        "claude-opus-4",
        "claude-haiku-4",
    ]
    skills = [
        "design",
        "review",
        "deploy",
        "research",
        "animate",
        "debug",
        "pdf",
        "slides",
        "diagram",
        "testing",
        "notes",
    ]
    for i in range(624):
        day = rng.choice([rng.randrange(365), int(364 * rng.random() ** 0.61)])
        t = start + timedelta(days=day, hours=int(rng.triangular(6, 23, 15)))
        source = int(rng.random() < (0.28 if day > 160 else 0.62))
        cwd = roots[int(rng.random() ** 2 * len(roots))]
        s = Session(
            source,
            str(i),
            cwd,
            t,
            days={t.date().isoformat()},
            branch=str(rng.randrange(96 if cwd == roots[0] else 45 if cwd == roots[1] else 9)),
            model=rng.choice(models[4:] if source else models[:4]),
            turns=rng.randrange(1, 11),
            tools=int(rng.random() ** 2 * 105),
            span=rng.random() ** 2 * 4 + 0.05,
        )
        if rng.random() < 0.26:
            s.birds = rng.randint(1, 9)
        s.skills = set(rng.choices(skills, weights=range(11, 0, -1), k=rng.randint(0, 3)))
        if rng.random() < 0.55:
            s.files.add(str(cwd / str(rng.randrange(14))))
        sessions.append(s)
    days = defaultdict(Counter)
    counts = [695, 345, 194, 117, 98, 74, 43, 19]
    for r, count in zip(roots, counts):
        for _ in range(count):
            days[r][(start + timedelta(days=rng.randrange(365))).date().isoformat()] += 1
    langs = {
        name: dict(added=n, removed=n // 4)
        for name, n in zip(
            ["TypeScript", "Python", "Rust", "Web", "Go"], [113423, 77656, 34322, 19765, 11643]
        )
    }
    prs = [7, 8, 9, 12, 16, 10, 4, 8, 10, 12, 18, 14]
    return aggregate(
        sessions,
        roots,
        year,
        zone,
        True,
        {},
        days,
        langs,
        Counter(dict(zip(roots, counts))),
        dict(months=prs, opened=sum(prs), merged=sum(prs) - 19),
        True,
    )


def clean(name):
    return re.sub(r"[^\w .:+-]", "", name, flags=re.UNICODE).strip()[:28] or "Unnamed"


def aggregate(
    sessions, roots, year, zone, names, aliases, commits, langs, changes, prs, example=False
):
    if not sessions:
        raise ValueError(
            "No primary sessions in this scope. Check --root, --year and the two log folders."
        )
    hourly = [[0] * 24 for _ in range(7)]
    monthly = [[0, 0] for _ in range(12)]
    daily = defaultdict(lambda: [0, 0])
    projects = defaultdict(lambda: [0, 0])
    branches = defaultdict(lambda: defaultdict(set))
    skills, models, kinds, flocks = Counter(), Counter(), Counter(), Counter()
    paths = defaultdict(lambda: [set(), set()])
    for i, s in enumerate(sessions):
        k = s.provider
        root = s.cwd if example else project(s.cwd, roots)
        projects[root][k] += 1
        if s.branch:
            branches[root][s.branch].add(k)
        if s.evidence != "prompt":
            hourly[s.start.weekday()][s.start.hour] += 1
        monthly[s.start.month - 1][k] += 1
        for d in s.days:
            daily[d][k] += 1
        for path in s.files:
            paths[path][k].add(i)
        if s.model:
            models[s.model] += 1
        skills.update(s.skills)
        if s.evidence == "transcript":
            kinds[species(s)] += 1
        if s.birds:
            flocks[s.birds] += 1

    def ranked(counter, kind):
        result = []
        for i, (key, count) in enumerate(counter.most_common()):
            public_model = kind == "Model" and re.fullmatch(
                r"(?:gpt-\d+(?:\.\d+)?[a-z]?|o\d+|claude-(?:opus|sonnet|haiku))(?:-(?:\d+|mini|nano|codex|max|pro|latest|high|low|medium|spark))*",
                key,
            )
            tag = clean(key) if names or public_model else f"{kind} {i + 1}"
            result.append([tag, count])
        return result

    group = []
    by_size = sorted(set(projects) | set(commits), key=lambda r: (-sum(projects[r]), str(r)))
    for i, r in enumerate(by_size):
        label = aliases.get(str(r), aliases.get(r.name))
        label = label or (r.name if names else None) or f"Project {i + 1:02}"
        b = Counter(2 if len(v) == 2 else next(iter(v)) for v in branches[r].values())
        group.append(
            dict(
                name=clean(label),
                sessions=projects[r],
                branches=[b[0], b[1], b[2]],
                changes=changes[r],
                commits=sum(commits.get(r, {}).values()),
            )
        )
    commits_by_day = sum((Counter(v) for v in commits.values()), Counter())
    counts = sorted([r["commits"] for r in group if r["commits"]], reverse=True)
    if len(counts) > 8:
        counts = counts[:7] + [sum(counts[7:])]
    unit = max(1, math.ceil(sum(counts) / 2300))
    scaled = [math.ceil(n / unit) for n in counts]
    diagram = landscape(scaled) if scaled else None
    dual = [pair for pair in paths.values() if all(pair)]
    editors = {i for pair in dual for side in pair for i in side}
    totals = [[k, v["added"], v["removed"]] for k, v in langs.items()]
    return dict(
        schema=1,
        year=year,
        zone=str(zone),
        demo=example,
        sessions=len(sessions),
        monthly=monthly,
        daily=dict(sorted(daily.items())),
        hourly=hourly,
        projects=group,
        models=ranked(models, "Model"),
        skills=ranked(skills, "Skill"),
        species=dict(kinds.most_common()),
        flocks=sorted(flocks.items()),
        pairs=sorted(([len(a), len(b)] for a, b in dual), reverse=True),
        editors=len(editors),
        edits=len(paths),
        pulls=prs,
        unit=unit,
        field=diagram,
        commits=dict(sorted(commits_by_day.items())),
        languages=sorted(totals, key=lambda x: -x[1]),
    )


def build(args, zone):
    if args.demo:
        return demo(args.year, zone), {}
    roots = tuple(sorted({p.expanduser().resolve() for p in args.root or [Path.cwd()]}))
    if not all(p.is_dir() for p in roots):
        raise ValueError("Each --root must be an existing directory")
    for folder in [*args.codex_archive, *args.claude_archive, args.claude_desktop]:
        if folder is not None and not folder.expanduser().is_dir():
            raise ValueError("Each provided archive or Desktop directory must exist.")
    sessions, audit = scan(
        roots,
        args.year,
        zone,
        args.codex_home.expanduser(),
        args.claude_home.expanduser(),
        codex_archives=[home.expanduser() for home in args.codex_archive],
        claude_archives=[home.expanduser() for home in args.claude_archive],
        desktop=args.claude_desktop.expanduser() if args.claude_desktop else None,
    )
    if not sessions:
        raise ValueError(
            "No primary sessions in this scope. Check --root, --year and the log folders."
        )
    projects = {project(s.cwd, roots) for s in sessions}
    commits, langs, changes, skips = (
        ({}, {}, Counter(), 0) if args.no_git else git_facts(projects, args.year, zone, args.email)
    )
    if skips:
        audit["skipped_repositories"] = skips
    prs = None
    if args.github:
        prs = github(args.github, args.year, zone)
    elif args.prs:
        prs = pulls(json.loads(args.prs.read_text(encoding="utf8")), args.year, zone)
    aliases = json.loads(args.aliases.read_text(encoding="utf8")) if args.aliases else {}
    if not isinstance(aliases, dict) or not all(isinstance(v, str) for v in aliases.values()):
        raise ValueError("Aliases must map folder names to labels.")
    return aggregate(
        sessions, roots, args.year, zone, args.names, aliases, commits, langs, changes, prs
    ), audit
