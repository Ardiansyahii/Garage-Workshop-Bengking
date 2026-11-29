import Swal from "sweetalert2";

/** Feedback error konsisten untuk aksi yang gagal, baik karena HTTP error maupun success:false. */
export function showErrorDialog(
  message,
  { title = "Gagal", theme = "dark" } = {},
) {
  const light = theme === "light";
  Swal.fire({
    icon: "error",
    title,
    text: message || "Terjadi kesalahan. Silakan coba lagi.",
    background: light ? "#FFFFFF" : "#09090b",
    color: light ? "#111111" : "#f4f4f5",
    confirmButtonColor: light ? "#111111" : "#dc2626",
  });
}
