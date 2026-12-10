// The phone's fetchTermCatalog, ported from frontend/src/services/courseService.js.
import { api } from "./api";
import { CURRENT_TERM } from "./terms";

/**
 * `term`'s catalogue as `{ courses, shown }`. A term with no courses in at all
 * (Spring 2027 until Tulane publishes it) shows the current term instead, and
 * `shown` says which term the courses are from.
 */
export async function fetchTermCatalog(term, query = "", limit = 50) {
  const courses = (await api.catalog(query, limit, term.code)) ?? [];
  if (courses.length > 0 || term.code === CURRENT_TERM.code) return { courses, shown: term };
  // An empty search may only mean nothing matched: the term is empty only if it lists nothing at all.
  const any = query.trim() ? ((await api.catalog("", 1, term.code)) ?? []) : courses;
  if (any.length > 0) return { courses, shown: term };
  return { courses: (await api.catalog(query, limit, CURRENT_TERM.code)) ?? [], shown: CURRENT_TERM };
}
