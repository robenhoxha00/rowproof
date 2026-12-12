// Adapted from Joyco's single-file dropzone, https://21st.dev/@joyco/components/file-dropzone
import { useDropzone } from "react-dropzone";
import { useState } from "react";
import { Table2, Upload, CheckCircle2 } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "./ui/cn";

export function FileDropzone({
  label,
  file,
  choose,
}: {
  label: string;
  file?: File;
  choose: (file: File) => void;
}) {
  const [error, setError] = useState("");
  const { isDragActive, getRootProps, getInputProps, open } = useDropzone({
    multiple: false,
    noClick: false,
    noKeyboard: true,
    onDrop(accepted, rejected) {
      if (rejected.length || !accepted.length) {
        setError("Choose one file at a time.");
        return;
      }
      setError("");
      choose(accepted[0]);
    },
  });
  return (
    <div>
      <div
        {...getRootProps({ role: "group", "aria-label": label + " report" })}
        className={cn(
          "relative flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed p-4 transition-colors",
          "drop",
          file && "loaded",
        )}
        data-dragging={isDragActive || undefined}
      >
        <input
          {...getInputProps()}
          accept=".csv,.tsv,.txt"
          aria-label={label}
        />
        {file ? (
          <>
            <CheckCircle2 className="text-primary" size={20} />
            <span className="filename">{file.name}</span>
          </>
        ) : (
          <>
            <div className="paper" aria-hidden="true">
              <Table2 size={24} strokeWidth={1.6} />
              <span>CSV</span>
            </div>
            <p>{isDragActive ? "Release to select" : "Drop a CSV here"}</p>
          </>
        )}
        <Button
          type="button"
          variant={file ? "ghost" : "outline"}
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
          aria-label={(file ? "Change " : "Choose ") + label + " file"}
        >
          <Upload />
          {file ? "Change" : "Choose file"}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
