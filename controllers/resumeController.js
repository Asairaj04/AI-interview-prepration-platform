
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const uploadResume = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a PDF or DOCX resume."
            });
        }

        let extractedText = "";

        const extension = req.file.originalname
            .split(".")
            .pop()
            .toLowerCase();

        if (extension === "pdf") {
            const pdfData = await pdfParse(req.file.buffer);
            extractedText = pdfData.text;
        } else if (extension === "docx") {
            const result = await mammoth.extractRawText({
                buffer: req.file.buffer
            });

            extractedText = result.value;
        }

        extractedText = extractedText.trim();

        if (!extractedText) {
            return res.status(422).json({
                success: false,
                message: "No readable text found in this resume."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Resume uploaded and text extracted successfully.",
            resume: {
                fileName: req.file.originalname,
                fileSize: req.file.size,
                fileType: extension
            },
            extractedText
        });

    } catch (error) {
        console.error("Resume extraction error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to extract resume text."
        });
    }
};

module.exports = {
    uploadResume
};
