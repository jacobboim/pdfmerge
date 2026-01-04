import React, { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { PDFDocument } from "pdf-lib";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import "./App.css";

// Separate component for each file item in the list
function SortableFileItem({ file, id, onRemove }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="file-card">
      <div className="drag-handle" {...attributes} {...listeners}>
        ⠿
      </div>
      <div className="file-info">
        <span className="file-name">{file.name}</span>
        <span className="file-size">{(file.size / 1024).toFixed(0)} KB</span>
      </div>
      <button className="remove-btn" onClick={() => onRemove(id)}>
        ✕
      </button>
    </div>
  );
}

function App() {
  const [files, setFiles] = useState([]); // Array of objects { id, file }
  const [isMerging, setIsMerging] = useState(false);

  // Setup sensors for drag-and-drop
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDrop = useCallback((acceptedFiles) => {
    const newFiles = acceptedFiles.map((file) => ({
      id: Math.random().toString(36).substr(2, 9),
      file: file,
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
  });

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      setFiles((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const removeFile = (id) => setFiles(files.filter((f) => f.id !== id));

  const mergePdfs = async () => {
    if (files.length < 2) return alert("Add at least 2 PDFs to merge");
    setIsMerging(true);
    try {
      const mergedPdf = await PDFDocument.create();
      for (const item of files) {
        const fileArrayBuffer = await item.file.arrayBuffer();
        const pdf = await PDFDocument.load(fileArrayBuffer);
        const copiedPages = await mergedPdf.copyPages(
          pdf,
          pdf.getPageIndices()
        );
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }
      const pdfBytes = await mergedPdf.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "merged_document.pdf";
      link.click();
    } catch (error) {
      alert("Error merging files. Make sure they are valid PDFs.");
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div className="container">
      <div className="header">
        <h1>PDF Toolkit</h1>
        <p>Drop, Reorder, and Merge</p>
      </div>

      <div {...getRootProps()} className="dropzone">
        <input {...getInputProps()} />
        <p style={{ fontSize: "18px", fontWeight: "500" }}>
          {isDragActive ? "Drop files here" : "Click or drag PDFs here"}
        </p>
        <p style={{ color: "#9ca3af", marginTop: "8px" }}>
          Files stay in your browser for privacy
        </p>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={files.map((f) => f.id)}
          strategy={verticalListSortingStrategy}
        >
          <div style={{ marginTop: "20px" }}>
            {files.map((item) => (
              <SortableFileItem
                key={item.id}
                id={item.id}
                file={item.file}
                onRemove={removeFile}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {files.length > 0 && (
        <div className="merge-section">
          <button className="btn-secondary" onClick={() => setFiles([])}>
            Clear All
          </button>
          <button
            className="btn-primary"
            onClick={mergePdfs}
            disabled={isMerging}
          >
            {isMerging ? "Merging..." : `Merge ${files.length} PDFs`}
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
