import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

let pyodideInstance = null;

const pyodideReady = loadPyodide().then((pyodide) => {
  pyodideInstance = pyodide;
  pyodide.setStdout({
    batched(text) {
      self.postMessage({ type: "stdout", text });
    }
  });
  pyodide.setStderr({
    batched(text) {
      self.postMessage({ type: "stderr", text });
    }
  });
  self.postMessage({ type: "ready" });
  return pyodide;
}).catch((error) => {
  self.postMessage({ type: "fatal", text: error && error.message ? error.message : String(error) });
  return null;
});

self.addEventListener("message", async (event) => {
  const data = event.data || {};
  if (data.type !== "run") return;

  try {
    const pyodide = await pyodideReady;
    if (!pyodide) {
      self.postMessage({ type: "error", text: "مفسّر Python غير متاح. أعد فتح الصفحة وتحقق من اتصال الإنترنت." });
      return;
    }

    const code = String(data.code || "");
    await pyodide.loadPackagesFromImports(code);
    const result = await pyodide.runPythonAsync(code);

    if (result !== undefined && result !== null) {
      let output;
      try {
        output = result.toString();
      } catch (_) {
        output = String(result);
      }
      if (output && output !== "None") {
        self.postMessage({ type: "result", text: output });
      }
      if (result && typeof result.destroy === "function") {
        result.destroy();
      }
    }
  } catch (error) {
    self.postMessage({
      type: "error",
      text: error && error.message ? error.message : String(error)
    });
  } finally {
    self.postMessage({ type: "done" });
  }
});
