"use client";

import {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/context/AuthContext";
import BannerAlert from "@/src/components/ui/BannerAlert";
import ConfirmModal from "@/src/components/ui/ConfirmModal";
import DocumentUploadCard from "@/src/components/documents/DocumentUploadCard";
import DocumentsTable from "@/src/components/documents/DocumentsTable";
import {
  getDocuments,
  uploadDocument,
  deleteDocument,
  processDocumentWorkflow,
} from "@/src/lib/api/documents";
import type { DocumentRecord } from "@/src/types/document";

export default function DocumentsPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getDocuments();
      setDocuments(data);
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to load documents.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const hasActiveJobs = useMemo(
    () =>
      documents.some(
        (d) => d.status === "QUEUED" || d.status === "PROCESSING"
      ),
    [documents]
  );

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => {
      void getDocuments()
        .then(setDocuments)
        .catch(() => {});
    }, 2500);
    return () => clearInterval(timer);
  }, [hasActiveJobs]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setBanner(null);
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.type !== "application/pdf") {
      setBanner({ type: "error", text: "Please select a valid PDF file." });
      setSelectedFile(null);
      event.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ type: "error", text: "The PDF must be 10 MB or smaller." });
      setSelectedFile(null);
      event.target.value = "";
      return;
    }
    setSelectedFile(file);
  }

  function clearSelectedFile() {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleUpload(runWorkflowAfter: boolean) {
    if (!selectedFile) {
      setBanner({
        type: "error",
        text: "Please select a PDF before uploading.",
      });
      return;
    }

    try {
      setUploading(true);
      setBanner(null);
      const uploaded = await uploadDocument(selectedFile);
      clearSelectedFile();

      if (runWorkflowAfter) {
        setProcessingId(uploaded.id);
        await processDocumentWorkflow(uploaded.id);
        setBanner({
          type: "success",
          text: `"${uploaded.filename}" uploaded and queued for background processing.`,
        });
        await loadDocuments();
        router.push(`/documents/${uploaded.id}`);
        return;
      }

      setBanner({
        type: "success",
        text: `"${uploaded.filename}" uploaded successfully.`,
      });
      await loadDocuments();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Upload failed.",
      });
    } finally {
      setUploading(false);
      setProcessingId(null);
    }
  }

  async function handleRunPipeline(doc: DocumentRecord) {
    try {
      setProcessingId(doc.id);
      setBanner(null);
      await processDocumentWorkflow(doc.id);
      setBanner({
        type: "success",
        text: `"${doc.filename}" queued for background processing.`,
      });
      await loadDocuments();
    } catch (error) {
      setBanner({
        type: "error",
        text:
          error instanceof Error ? error.message : "Workflow execution failed.",
      });
    } finally {
      setProcessingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    try {
      setDeletingId(target.id);
      await deleteDocument(target.id);
      setDeleteTarget(null);
      setBanner({
        type: "success",
        text: `"${target.filename}" has been archived.`,
      });
      await loadDocuments();
    } catch (error) {
      setBanner({
        type: "error",
        text: error instanceof Error ? error.message : "Delete failed.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const matchesSearch = doc.filename
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || doc.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [documents, searchQuery, statusFilter]);

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Document Dashboard
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload invoice PDFs, run text &amp; AI extraction, validate totals,
          and trigger PO matching.
        </p>
      </div>

      {banner && <BannerAlert type={banner.type} text={banner.text} />}

      {hasPermission("DOCUMENT_UPLOAD") && (
        <DocumentUploadCard
          fileInputRef={fileInputRef}
          selectedFile={selectedFile}
          uploading={uploading}
          processingId={processingId}
          onFileChange={handleFileChange}
          onUpload={(runAfter) => void handleUpload(runAfter)}
        />
      )}

      <DocumentsTable
        documents={filteredDocuments}
        loading={loading}
        processingId={processingId}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        canProcess={hasPermission("DOCUMENT_PROCESS")}
        canDelete={hasPermission("DOCUMENT_DELETE")}
        onSearchChange={setSearchQuery}
        onStatusFilterChange={setStatusFilter}
        onRefresh={() => void loadDocuments()}
        onRunPipeline={(doc) => void handleRunPipeline(doc)}
        onRequestDelete={setDeleteTarget}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Document?"
        confirmLabel="Confirm Delete"
        loading={deletingId !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        description={
          deleteTarget && (
            <>
              Are you sure you want to delete{" "}
              <strong className="text-slate-900">{deleteTarget.filename}</strong>
              ? This will archive the document from your active list while
              preserving associated invoice data, review tasks, and audit
              history.
            </>
          )
        }
      />
    </div>
  );
}
