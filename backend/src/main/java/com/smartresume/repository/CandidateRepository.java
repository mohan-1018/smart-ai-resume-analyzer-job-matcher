package com.smartresume.repository;

import com.smartresume.model.CandidateRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CandidateRepository extends JpaRepository<CandidateRecord, String> {
    List<CandidateRecord> findAllByOrderByCreatedAtDesc();
}
