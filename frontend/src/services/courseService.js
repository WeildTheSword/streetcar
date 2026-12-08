import { CURRENT_TERM } from "@/lib/terms";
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
 * A term's catalogue, searched by code, title or topic: each course with its
 * sections, instructors and RateMyProfessors ratings, as the phone reads it.
 * `term` is a Tulane term code; without one the server gives Fall 2026.
 */
export async function fetchCatalog(query = "", limit = 50, term) {
  const forTerm = term ? `&term=${encodeURIComponent(term)}` : "";
  try {
    return await request(`/catalog?q=${encodeURIComponent(query.trim())}&limit=${limit}${forTerm}`);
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

/**
 * `term`'s catalogue as `{ courses, shown }`. A term with no courses in at all
 * (Spring 2027 until Tulane publishes it) shows the current term instead, and
 * `shown` says which term the courses are from.
 */
export async function fetchTermCatalog(term, query = "", limit = 50) {
  const courses = (await fetchCatalog(query, limit, term.code)) ?? [];
  if (courses.length > 0 || term.code === CURRENT_TERM.code) return { courses, shown: term };
  // An empty search may only mean nothing matched: the term is empty only if it lists nothing at all.
  const any = query.trim() ? ((await fetchCatalog("", 1, term.code)) ?? []) : courses;
  if (any.length > 0) return { courses, shown: term };
  return { courses: (await fetchCatalog(query, limit, CURRENT_TERM.code)) ?? [], shown: CURRENT_TERM };
}
