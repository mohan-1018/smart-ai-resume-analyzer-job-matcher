package com.smartresume;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class SmartResumeApplication {

    public static void main(String[] args) {
        SpringApplication.run(SmartResumeApplication.class, args);
        System.out.println("==============================================");
        System.out.println("  Smart-AI Resume Analyzer Backend Running!");
        System.out.println("  API: http://localhost:8080/api");
        System.out.println("==============================================");
    }
}

