package com.streetcar.backend.controller;

import com.streetcar.backend.model.CatalogCourseView;
import com.streetcar.backend.service.CatalogService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class CatalogController {
    private final CatalogService catalog;

    public CatalogController(CatalogService catalog) {
        this.catalog = catalog;
    }

    /** One term's courses, Fall 2026 (202630) when no term is given; an unknown term is an empty list. */
    @GetMapping("/catalog")
    public List<CatalogCourseView> search(@RequestParam(defaultValue = CatalogService.TERM) String term,
                                          @RequestParam(required = false) String q,
                                          @RequestParam(required = false) Integer limit) {
        return catalog.search(term, q, limit);
    }
}
