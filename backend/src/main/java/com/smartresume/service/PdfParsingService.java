package com.smartresume.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.ByteArrayInputStream;

@Service
public class PdfParsingService {

    /**
     * Extracts text from a PDF file uploaded as MultipartFile
     */
    public String extractTextFromPdf(MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        return extractTextFromBytes(bytes);
    }

    public String extractTextFromDocument(MultipartFile file) throws IOException {
        String contentType = file.getContentType();
        String originalFilename = file.getOriginalFilename();
        String filename = originalFilename == null ? "" : originalFilename.toLowerCase();
        if ("application/pdf".equalsIgnoreCase(contentType) || filename.endsWith(".pdf")) {
            return extractTextFromPdf(file);
        }
        if ("application/vnd.openxmlformats-officedocument.wordprocessingml.document".equalsIgnoreCase(contentType)
                || filename.endsWith(".docx")) {
            try (XWPFDocument document = new XWPFDocument(new ByteArrayInputStream(file.getBytes()))) {
                StringBuilder text = new StringBuilder();
                document.getParagraphs().forEach(paragraph -> text.append(paragraph.getText()).append('\n'));
                return text.toString();
            }
        }
        throw new IOException("Only PDF and DOCX documents are supported.");
    }

    /**
     * Extracts text from PDF byte array
     */
    public String extractTextFromBytes(byte[] pdfBytes) throws IOException {
        try (PDDocument document = Loader.loadPDF(pdfBytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            return stripper.getText(document);
        }
    }
}

