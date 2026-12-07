import { HttpError, NetworkError, request } from "./httpClient";

export async function fetchCourses() {
  try {
    return await request("/courses");
  } catch (error) {
    if (error instanceof HttpError) {
      throw new Error("Failed to fetch courses");
    }
    throw error;
  }
}

/**
 * The Fall 2026 catalogue, searched by code, title or topic: each course with
 * its sections, instructors and RateMyProfessors ratings, as the phone reads it.
 */
export async function fetchCatalog(query = "", limit = 50) {
  try {
    return await request(`/catalog?q=${encodeURIComponent(query.trim())}&limit=${limit}`);
  } catch (error) {
    if (error instanceof NetworkError) {
      throw new Error("Unable to reach the server. Check that the API is running and try again.");
    }
    if (error instanceof HttpError) {
      throw new Error(error.body?.message || "Unable to load the catalogue. Please try again.");
    }
    throw error;
  }
}
