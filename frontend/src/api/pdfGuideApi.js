import api from "../utils/axiosInstance";

export async function getPdfStudyGuide() {
  const response = await api.get("/api/content/pdf-guide");
  return response?.data ?? response;
}

export function getPdfFileUrl(page = null) {
  const baseUrl = (api.defaults.baseURL || "http://localhost:5000").replace(/\/$/, "");
  const url = `${baseUrl}/api/content/pdf-file`;
  return page ? `${url}#page=${page}` : url;
}

export default { getPdfStudyGuide, getPdfFileUrl };
