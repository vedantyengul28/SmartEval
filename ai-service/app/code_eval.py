"""Programming-answer evaluation.

Execution is REAL: answers are either submitted to a configured Judge0 instance
or run in a local subprocess sandbox (compiler/interpreter must be on PATH).
Nothing is simulated — if neither engine is available an explicit error is
raised so the backend reports AI_UNAVAILABLE instead of inventing results.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import time
import urllib.request

from .config import settings
from .feedback import code_feedback
from .schemas import CodeEvalRequest, CodeEvalResponse, TestResultOut

TIME_LIMIT_SECONDS = 6

_JUDGE0_LANGUAGE_IDS = {
    "python": 71,
    "python3": 71,
    "javascript": 63,
    "js": 63,
    "node": 63,
    "c": 50,
    "cpp": 54,
    "c++": 54,
    "java": 62,
}

_LOCAL = {
    "python": {"ext": ".py", "compile": None, "run": ["python"]},
    "python3": {"ext": ".py", "compile": None, "run": ["python"]},
    "javascript": {"ext": ".js", "compile": None, "run": ["node"]},
    "js": {"ext": ".js", "compile": None, "run": ["node"]},
    "node": {"ext": ".js", "compile": None, "run": ["node"]},
    "c": {"ext": ".c", "compile": ["gcc", "{src}", "-O2", "-o", "{exe}"], "run": ["{exe}"]},
    "cpp": {"ext": ".cpp", "compile": ["g++", "{src}", "-O2", "-o", "{exe}"], "run": ["{exe}"]},
    "c++": {"ext": ".cpp", "compile": ["g++", "{src}", "-O2", "-o", "{exe}"], "run": ["{exe}"]},
}


class ExecutionUnavailable(RuntimeError):
    """Raised when no executor can run the submitted code."""


def _normalise(text: str) -> str:
    return "\n".join(line.rstrip() for line in (text or "").replace("\r\n", "\n").split("\n")).strip()


def _judge0_available() -> bool:
    if not settings.judge0_url:
        return False
    try:
        with urllib.request.urlopen(settings.judge0_url.rstrip("/") + "/about", timeout=3):
            return True
    except Exception:
        return False


def _run_judge0(language: str, source: str, stdin: str, expected: str) -> tuple[str, str, int, str]:
    """Return (stdout, stderr, runtime_ms, status)."""
    language_id = _JUDGE0_LANGUAGE_IDS.get(language.lower())
    if language_id is None:
        raise ExecutionUnavailable(f"Judge0 does not know the language '{language}'.")

    payload = json.dumps(
        {
            "source_code": source,
            "language_id": language_id,
            "stdin": stdin,
            "expected_output": expected,
        }
    ).encode()
    headers = {"Content-Type": "application/json"}
    if settings.judge0_api_key:
        headers["X-RapidAPI-Key"] = settings.judge0_api_key

    url = settings.judge0_url.rstrip("/") + "/submissions?base64_encoded=false&wait=true"
    request = urllib.request.Request(url, data=payload, headers=headers, method="POST")
    with urllib.request.urlopen(request, timeout=TIME_LIMIT_SECONDS + 6) as response:
        data = json.loads(response.read().decode())

    stdout = data.get("stdout") or ""
    stderr = data.get("stderr") or data.get("compile_output") or ""
    runtime_ms = int(float(data.get("time") or 0) * 1000)
    status = (data.get("status") or {}).get("description") or "Completed"
    return stdout, stderr, runtime_ms, status


def _run_local(language: str, source: str, stdin: str) -> tuple[str, str, int]:
    """Compile (if needed) and execute the code in a temporary directory."""
    spec = _LOCAL.get(language.lower())
    if spec is None:
        raise ExecutionUnavailable(f"No local executor for the language '{language}'.")

    interpreter = spec["run"][0]
    if spec["compile"] is not None and shutil.which(spec["compile"][0]) is None:
        raise ExecutionUnavailable(f"{spec['compile'][0]} is not installed on this host.")
    if spec["compile"] is None and shutil.which(interpreter) is None:
        raise ExecutionUnavailable(f"{interpreter} is not installed on this host.")

    with tempfile.TemporaryDirectory() as workdir:
        source_path = f"{workdir}/Main{spec['ext']}"
        exe_path = f"{workdir}/Main.exe"
        with open(source_path, "w", encoding="utf-8") as handle:
            handle.write(source)

        if spec["compile"] is not None:
            compile_cmd = [
                part.format(src=source_path, exe=exe_path) for part in spec["compile"]
            ]
            compiled = subprocess.run(
                compile_cmd, capture_output=True, text=True, timeout=TIME_LIMIT_SECONDS
            )
            if compiled.returncode != 0:
                return "", compiled.stderr or "Compilation failed.", 0
            run_cmd = [part.format(exe=exe_path) for part in spec["run"]]
        else:
            run_cmd = [interpreter, source_path]

        started = time.perf_counter()
        try:
            result = subprocess.run(
                run_cmd,
                input=stdin,
                capture_output=True,
                text=True,
                timeout=TIME_LIMIT_SECONDS,
                cwd=workdir,
            )
        except subprocess.TimeoutExpired:
            return "", f"Time limit exceeded ({TIME_LIMIT_SECONDS}s).", TIME_LIMIT_SECONDS * 1000
        runtime_ms = int((time.perf_counter() - started) * 1000)
        return result.stdout, result.stderr, runtime_ms


def evaluate_code(req: CodeEvalRequest) -> CodeEvalResponse:
    language = (req.language or "python").strip().lower()
    source = req.sourceCode or ""
    test_cases = list(req.testCases or [])
    max_marks = float(req.maxMarks or 0.0)

    use_judge0 = _judge0_available()
    if not use_judge0 and language not in _LOCAL:
        raise ExecutionUnavailable(f"No executor available for the language '{language}'.")
    if not use_judge0:
        interpreter = _LOCAL[language]["run"][0]
        compiler = _LOCAL[language]["compile"]
        if compiler is not None and shutil.which(compiler[0]) is None:
            raise ExecutionUnavailable(f"{compiler[0]} is not installed on this host.")
        if compiler is None and shutil.which(interpreter) is None:
            raise ExecutionUnavailable(f"{interpreter} is not installed on this host.")

    if not test_cases:
        return CodeEvalResponse(
            suggestedMarks=0.0,
            maxMarks=max_marks,
            confidence=0.0,
            passed=0,
            total=0,
            testResults=[],
            feedback="No test cases were defined; the code could not be scored automatically.",
            engine="judge0" if use_judge0 else "local-sandbox",
        )

    results: list[TestResultOut] = []
    failed_labels: list[str] = []
    passed_count = 0

    for case in test_cases:
        try:
            if use_judge0:
                stdout, stderr, runtime_ms, status = _run_judge0(
                    language, source, case.input, case.expectedOutput
                )
                ok = _normalise(stdout) == _normalise(case.expectedOutput)
                detail = "" if ok else (stderr or status)
            else:
                stdout, stderr, runtime_ms = _run_local(language, source, case.input)
                ok = _normalise(stdout) == _normalise(case.expectedOutput)
                detail = "" if ok else (stderr or f"expected {case.expectedOutput!r}, got {stdout!r}")
        except subprocess.TimeoutExpired:
            ok, runtime_ms, detail = False, TIME_LIMIT_SECONDS * 1000, "Time limit exceeded."
        except ExecutionUnavailable:
            raise
        except Exception as exc:  # pragma: no cover - defensive
            ok, runtime_ms, detail = False, 0, f"Execution error: {exc}"

        if ok:
            passed_count += 1
        else:
            failed_labels.append(case.label or f"case {len(results) + 1}")

        results.append(
            TestResultOut(
                label=case.label or f"case {len(results) + 1}",
                passed=ok,
                runtimeMs=runtime_ms,
                isHidden=case.isHidden,
                detail=detail,
            )
        )

    total = len(test_cases)
    suggested = round(max_marks * passed_count / total, 1) if total else 0.0

    return CodeEvalResponse(
        suggestedMarks=suggested,
        maxMarks=max_marks,
        confidence=0.9,
        passed=passed_count,
        total=total,
        testResults=results,
        feedback=code_feedback(passed_count, total, failed_labels),
        engine="judge0" if use_judge0 else "local-sandbox",
    )
