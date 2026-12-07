package com.streetcar.backend.repository;

import com.streetcar.backend.model.CatalogCourse;
import com.streetcar.backend.model.CatalogSection;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/** Read-only access to the full term schedule; CatalogImporter is what fills the tables. */
public interface CatalogRepository extends Repository<CatalogCourse, Long> {

    /** Courses of a term whose lower-cased code or title matches the LIKE pattern, by code. */
    @Query("""
            select c from CatalogCourse c
            where c.term = :term
              and (lower(c.code) like :pattern escape '\\' or lower(c.title) like :pattern escape '\\')
            order by c.code""")
    List<CatalogCourse> search(@Param("term") String term, @Param("pattern") String pattern, Pageable page);

    /** Which of these codes are in the catalogue, in any term. */
    @Query("select distinct c.code from CatalogCourse c where c.code in :codes")
    List<String> findCodes(@Param("codes") Collection<String> codes);

    /** The courses of a term with one of these codes. */
    @Query("select c from CatalogCourse c where c.term = :term and c.code in :codes")
    List<CatalogCourse> findCourses(@Param("term") String term, @Param("codes") Collection<String> codes);

    /** The sections of these courses. */
    @Query("select s from CatalogSection s where s.courseId in :courseIds order by s.courseId, s.section, s.crn")
    List<CatalogSection> findSections(@Param("courseIds") Collection<Long> courseIds);
}
