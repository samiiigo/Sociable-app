package com.sociable.dto;

import java.util.List;

public record RsvpPage(List<RsvpAttendee> content, int page, int size, long totalElements) {
}
