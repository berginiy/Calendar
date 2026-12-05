package com.example.officebooking.remotework;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RemoteWorkReportRepository extends JpaRepository<RemoteWorkReport, Long> {

    Optional<RemoteWorkReport> findByUser_IdAndReportDate(Long userId, LocalDate date);

    @Query("select r from RemoteWorkReport r join fetch r.user where r.reportDate = :date")
    List<RemoteWorkReport> findAllByDateWithUser(@Param("date") LocalDate date);

    @Query("select r from RemoteWorkReport r join fetch r.user where r.reportDate between :from and :to "
            + "and (:userId is null or r.user.id = :userId) "
            + "order by r.reportDate desc, r.user.lastName asc, r.user.firstName asc")
    List<RemoteWorkReport> findInPeriodWithUser(@Param("from") LocalDate from, @Param("to") LocalDate to,
                                                @Param("userId") Long userId);
}
