package com.fitus.common;

import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String title;
    private final String errorType;

    public ApiException(HttpStatus status, String title, String detail, String errorType) {
        super(detail);
        this.status = status;
        this.title = title;
        this.errorType = errorType;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getTitle() {
        return title;
    }

    public String getErrorType() {
        return errorType;
    }
}
