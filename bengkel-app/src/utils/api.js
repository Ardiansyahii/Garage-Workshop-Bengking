export async function fetchWithAuth(endpoint, options = {}) {
  if (typeof window === "undefined") {
    return fetch(endpoint, options);
  }

  const headers = { ...(options.headers || {}) };

  if (
    options.body !== undefined &&
    typeof options.body === "string" &&
    !headers["Content-Type"] &&
    !headers["content-type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const requestOptions = {
    ...options,
    headers,
    credentials: "same-origin",
  };

  const response = await fetch(endpoint, requestOptions);

  if (response.status === 401) {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      //-ignore — cookie mungkin sudah expired
    }
    localStorage.removeItem("user");
    localStorage.removeItem("user_session");
    window.location.replace("/login");
    return null;
  }

  const contentType = response.headers.get("content-type") || "";
  const isJsonResponse = contentType.includes("application/json");

  if (response.status === 204) {
    return null;
  }

  if (!response.ok) {
    const errorData = isJsonResponse
      ? await response.json()
      : await response.text();
    const message =
      typeof errorData === "object" && errorData && errorData.message
        ? errorData.message
        : "Request gagal";
    throw new Error(message);
  }

  return isJsonResponse ? response.json() : response.text();
}
