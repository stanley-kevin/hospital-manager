const fs = require('fs');
const Tesseract = require('tesseract.js');
const pdfParse = require('pdf-parse');
const Prescription = require('../models/Prescription');

const EDITING_SOFTWARE_MARKERS = ['photoshop', 'adobe', 'gimp', 'canva', 'illustrator', 'coreldraw', 'snapseed', 'picsart'];

function detectImageManipulationMarkers(fileBuffer) {
    const flags = [];
    const headerSample = fileBuffer.slice(0, Math.min(fileBuffer.length, 65536)).toString('latin1').toLowerCase();
    for (const marker of EDITING_SOFTWARE_MARKERS) {
        if (headerSample.includes(marker)) {
            flags.push({
                code: 'POSSIBLE_IMAGE_MANIPULATION',
                severity: 'high',
                message: `File metadata contains editing software signature ("${marker}"). Manual pharmacist verification required.`,
            });
            break;
        }
    }
    return flags;
}

function parsePrescriptionTextHeuristically(rawText) {
    const text = (rawText || '').replace(/\r/g, '');
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

    const extractMatch = (regex) => {
        const m = text.match(regex);
        return m && m[1] ? m[1].trim() : null;
    };

    const patientName = extractMatch(/(?:patient\s*name|name\s*of\s*patient|patient)\s*[:\-]\s*([^\n,;]+)/i);
    const doctorName = extractMatch(/(?:dr\.?|doctor\s*name|physician)\s*[:\-]?\s*([A-Za-z.\s]{3,50})/i);
    const doctorRegNo = extractMatch(/(?:reg(?:istration)?\.?\s*(?:no|num|#)|mci|nmc|license)\s*[:\-.]?\s*([A-Z0-9\-\/]{4,25})/i);
    const hospitalName = extractMatch(/(?:hospital|clinic|medical\s*center|healthcare)\s*[:\-]?\s*([^\n,;]{3,60})/i);
    const prescriptionDate = extractMatch(/(?:date|rx\s*date|dated)\s*[:\-]?\s*(\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/i)
        || extractMatch(/(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/);

    const signatureDetected = /(?:signature|signed\s*by|dr\.\s*sign|sd\/\-)/i.test(text);

    // Heuristic medicine extraction from lines containing dosage units or Rx markers
    const medicines = [];
    const medRegex = /(?:^|\s)([A-Z][a-zA-Z0-9\-\s]{2,35}?)\s+(\d+\s*(?:mg|mcg|g|ml|iu))\b(.*)$/i;
    for (const line of lines) {
        const m = line.match(medRegex);
        if (m) {
            const rest = (m[3] || '').trim();
            const freqMatch = rest.match(/(1-0-1|1-1-1|0-0-1|1-0-0|OD|BD|TDS|QID|SOS|once\s+daily|twice\s+daily)/i);
            const durMatch = rest.match(/(\d+\s*(?:days?|weeks?|months?))/i);
            medicines.push({
                name: m[1].trim(),
                dosage: m[2].trim(),
                frequency: freqMatch ? freqMatch[1] : 'As directed',
                duration: durMatch ? durMatch[1] : 'Not specified',
            });
        }
    }

    return {
        patientName,
        doctorName,
        doctorRegNo,
        hospitalName,
        prescriptionDate,
        medicines,
        signatureDetected,
    };
}

async function enhanceWithGeminiIfConfigured(rawText, heuristicData) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !rawText || rawText.trim().length < 20) {
        return heuristicData;
    }

    try {
        const prompt = `You are a medical document OCR parser. Extract structured fields from the following prescription OCR text. Return ONLY valid JSON with keys: patientName, doctorName, doctorRegNo, hospitalName, prescriptionDate (YYYY-MM-DD or null), signatureDetected (boolean), medicines (array of { name, dosage, frequency, duration }), and aiNotes (short string). Do NOT verify authenticity.\n\nOCR TEXT:\n${rawText.slice(0, 6000)}`;

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
                }),
            }
        );

        if (!response.ok) return heuristicData;
        const json = await response.json();
        const textOut = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!textOut) return heuristicData;

        const parsed = JSON.parse(textOut);
        return {
            patientName: parsed.patientName || heuristicData.patientName,
            doctorName: parsed.doctorName || heuristicData.doctorName,
            doctorRegNo: parsed.doctorRegNo || heuristicData.doctorRegNo,
            hospitalName: parsed.hospitalName || heuristicData.hospitalName,
            prescriptionDate: parsed.prescriptionDate || heuristicData.prescriptionDate,
            medicines: Array.isArray(parsed.medicines) && parsed.medicines.length > 0 ? parsed.medicines : heuristicData.medicines,
            signatureDetected: typeof parsed.signatureDetected === 'boolean' ? parsed.signatureDetected : heuristicData.signatureDetected,
            aiNotes: parsed.aiNotes || null,
        };
    } catch {
        return heuristicData;
    }
}

async function runAIScreening({ prescriptionId, filePath, mimeType, fileSha256, patientAccountName }) {
    let ocrRawText = '';
    let ocrConfidence = null;
    const suspiciousFlags = [];

    const fileBuffer = fs.readFileSync(filePath);

    try {
        if (mimeType === 'application/pdf') {
            const pdfData = await pdfParse(fileBuffer);
            ocrRawText = (pdfData.text || '').trim();
            if (ocrRawText.length < 25) {
                suspiciousFlags.push({
                    code: 'UNREADABLE_OR_SCANNED_PDF',
                    severity: 'medium',
                    message: 'PDF contains little or no selectable text (possibly scanned image PDF). Pharmacist visual review required.',
                });
            }
        } else {
            const ocrResult = await Tesseract.recognize(filePath, 'eng');
            ocrRawText = (ocrResult?.data?.text || '').trim();
            ocrConfidence = Math.round(ocrResult?.data?.confidence || 0);
            if (ocrConfidence < 45 || ocrRawText.length < 20) {
                suspiciousFlags.push({
                    code: 'LOW_OCR_CONFIDENCE',
                    severity: 'medium',
                    message: `Document text clarity is low (OCR confidence: ${ocrConfidence}%). Please inspect image legibility.`,
                });
            }
        }
    } catch (err) {
        suspiciousFlags.push({
            code: 'OCR_EXTRACTION_INCOMPLETE',
            severity: 'medium',
            message: 'Automated OCR could not fully read this document. Manual pharmacist inspection required.',
        });
    }

    // Check editing software / manipulation markers
    suspiciousFlags.push(...detectImageManipulationMarkers(fileBuffer));

    // Check duplicate uploads by SHA-256
    const duplicates = await Prescription.findDuplicatesByHash(fileSha256, prescriptionId);
    if (duplicates.length > 0) {
        suspiciousFlags.push({
            code: 'DUPLICATE_PRESCRIPTION_UPLOAD',
            severity: 'high',
            message: `Identical document hash already exists on file (Prescription #${duplicates[0].id}).`,
        });
    }

    const heuristicData = parsePrescriptionTextHeuristically(ocrRawText);
    const extractedData = await enhanceWithGeminiIfConfigured(ocrRawText, heuristicData);

    // Check missing / inconsistent information
    if (!extractedData.doctorName) {
        suspiciousFlags.push({
            code: 'MISSING_DOCTOR_INFO',
            severity: 'medium',
            message: 'Doctor name could not be reliably extracted from the document.',
        });
    }
    if (!extractedData.doctorRegNo) {
        suspiciousFlags.push({
            code: 'MISSING_DOCTOR_REG_NO',
            severity: 'low',
            message: 'Doctor registration number was not detected automatically.',
        });
    }
    if (!extractedData.signatureDetected) {
        suspiciousFlags.push({
            code: 'SIGNATURE_NOT_DETECTED',
            severity: 'medium',
            message: 'Doctor signature marker not detected by automated screening.',
        });
    }
    if (!extractedData.medicines || extractedData.medicines.length === 0) {
        suspiciousFlags.push({
            code: 'NO_MEDICINES_EXTRACTED',
            severity: 'medium',
            message: 'Medicine list could not be parsed automatically; pharmacist must read prescription directly.',
        });
    }
    if (
        extractedData.patientName &&
        patientAccountName &&
        !extractedData.patientName.toLowerCase().includes(patientAccountName.split(' ')[0].toLowerCase())
    ) {
        suspiciousFlags.push({
            code: 'PATIENT_NAME_MISMATCH',
            severity: 'medium',
            message: `Extracted patient name ("${extractedData.patientName}") differs from account name ("${patientAccountName}").`,
        });
    }

    // Check expired prescription date (> 180 days)
    if (extractedData.prescriptionDate) {
        const parsedDate = new Date(extractedData.prescriptionDate);
        if (!Number.isNaN(parsedDate.getTime())) {
            const ageDays = (Date.now() - parsedDate.getTime()) / (1000 * 60 * 60 * 24);
            if (ageDays > 180) {
                suspiciousFlags.push({
                    code: 'EXPIRED_PRESCRIPTION_DATE',
                    severity: 'high',
                    message: `Prescription date (${extractedData.prescriptionDate}) appears older than 180 days.`,
                });
            }
        }
    }

    const hasHighOrMediumFlags = suspiciousFlags.some((f) => f.severity === 'high' || f.severity === 'medium');
    const nextStatus = hasHighOrMediumFlags ? 'Requires Pharmacist Review' : 'AI Screening Completed';

    extractedData.ocrConfidence = ocrConfidence;
    extractedData.disclaimer = 'AI screening is assistive only and is NOT definitive proof of authenticity. Final approval requires a licensed pharmacist.';

    return Prescription.updateAIScreening(prescriptionId, {
        status: nextStatus,
        ocrRawText,
        extractedData,
        suspiciousFlags,
    });
}

module.exports = { runAIScreening };

