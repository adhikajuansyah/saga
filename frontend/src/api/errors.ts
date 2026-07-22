interface ApiErrorDetailItem {
  loc?: (string | number)[];
  msg?: string;
}

interface ApiErrorResponse {
  response?: {
    data?: {
      detail?: string | ApiErrorDetailItem[];
    };
  };
}

export function extractErrorMessage(err: unknown, fallback = "Request failed"): string {
  const detail = (err as ApiErrorResponse)?.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = item.loc?.[item.loc.length - 1];
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .filter(Boolean)
      .join("; ");
  }

  return fallback;
}
