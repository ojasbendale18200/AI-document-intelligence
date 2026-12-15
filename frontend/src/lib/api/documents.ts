import { apiFetch } from "./client";
import type { DocumentRecord } from "@/src/types/document";

export async function getDocumentPdf(documentId: string): Promise<Blob> {
  const response = await apiFetch(`/api/documents/${documentId}/download`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Unable to load invoice PDF");
  }

  const blob = await response.blob();

  if (blob.type !== "application/pdf") {
    throw new Error("The requested document is not a PDF");
  }

  return blob;
}

export async function getDocuments(): Promise<DocumentRecord[]> {
  const res = await apiFetch("/api/documents", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to load documents");
  }
  return json.data ?? [];
}

export async function getDocumentById(id: string): Promise<DocumentRecord> {
  const res = await apiFetch(`/api/documents/${id}`, { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Document not found");
  }
  return json.data;
}

export async function uploadDocument(file: File): Promise<DocumentRecord> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await apiFetch("/api/documents/upload", {
    method: "POST",
    body: formData,
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Upload failed");
  }
  return json.data;
}

export async function deleteDocument(id: string): Promise<void> {
  const res = await apiFetch(`/api/documents/${id}`, { method: "DELETE" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to delete document");
  }
}

export async function extractDocumentText(id: string) {
  const res = await apiFetch(`/api/documents/${id}/extract`, { method: "POST" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "PDF text extraction failed");
  }
  return json.data;
}

export async function analyzeDocumentInvoice(id: string) {
  const res = await apiFetch(`/api/documents/${id}/analyze`, { method: "POST" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "AI invoice extraction failed");
  }
  return json.data;
}

export async function validateDocumentInvoice(id: string) {
  const res = await apiFetch(`/api/documents/${id}/validate`, {
    method: "POST",
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Invoice validation failed");
  }
  return json.data;
}

export async function matchDocumentPurchaseOrder(id: string) {
  const res = await apiFetch(`/api/documents/${id}/match-po`, {
    method: "POST",
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Purchase order matching failed");
  }
  return json.data;
}

export async function processDocumentWorkflow(id: string) {
  const res = await apiFetch(`/api/documents/${id}/process`, { method: "POST" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Workflow processing failed");
  }
  return json.data as {
    document: DocumentRecord;
    threadId: string;
    jobId?: string;
  };
}

export interface DocumentJobStatusResponse {
  documentId: string;
  documentStatus: string;
  job: {
    jobId: string;
    name: string;
    state: string;
    attemptsMade: number;
    maxAttempts: number;
    failedReason: string | null;
    timestamp: number;
    processedOn: number | null;
    finishedOn: number | null;
  } | null;
}

export async function getDocumentJobStatus(
  id: string
): Promise<DocumentJobStatusResponse> {
  const res = await apiFetch(`/api/documents/${id}/job-status`, {
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to fetch job status");
  }
  return json.data;
}

export async function reindexAllDocuments(force = false): Promise<{
  totalCandidates: number;
  indexedCount: number;
  failedCount: number;
  totalChunks: number;
}> {
  const res = await apiFetch(
    `/api/documents/reindex-all${force ? "?force=true" : ""}`,
    { method: "POST" }
  );
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Failed to index documents.");
  }
  return json.data;
}
