
/* =====================================================
   COSMOS - PROFESSIONAL RESUME BUILDER
   Completely Blank Resume Template
   No Automatic COSMOS Analysis
   ===================================================== */

document.addEventListener("DOMContentLoaded", initializeResumeBuilder);


/* =====================================================
   INITIALIZE
   ===================================================== */

function initializeResumeBuilder() {

    if (
        typeof requireCosmosStudent === "function" &&
        !requireCosmosStudent()
    ) {
        return;
    }

    const fields = [
        "fullName",
        "headline",
        "email",
        "phone",
        "location",
        "summary",
        "education",
        "skills",
        "experience",
        "projects",
        "certifications",
        "signatureName"
    ];

    // Start with empty fields
    fields.forEach(id => {
        const field = document.getElementById(id);

        if (field) {
            field.value = "";
        }
    });

    // Clear messages
    const message = document.getElementById("builderMessage");

    if (message) {
        message.textContent = "";
    }

    // Live preview
    document
        .querySelectorAll(".builder-panel input, .builder-panel textarea")
        .forEach(field => {
            field.addEventListener("input", renderResumePreview);
        });

    // PDF download
    document
        .getElementById("downloadResumeButton")
        ?.addEventListener("click", downloadResumePdf);

    // LinkedIn
    document
        .getElementById("linkedinJobsButton")
        ?.addEventListener("click", openLinkedInJobs);

    renderResumePreview();
}


/* =====================================================
   GET FIELD VALUE
   ===================================================== */

function fieldValue(id) {

    return document.getElementById(id)?.value.trim() || "";

}


/* =====================================================
   CREATE RESUME ELEMENTS
   ===================================================== */

function createResumeElement(tag, text, className = "") {

    const element = document.createElement(tag);

    element.textContent = text;

    if (className) {
        element.className = className;
    }

    return element;
}


/* =====================================================
   ADD RESUME SECTION
   ===================================================== */

function addResumeSection(preview, title, content) {

    if (!content) return;

    const section = document.createElement("section");

    section.className = "preview-section";

    const heading = createResumeElement("h2", title);

    const paragraph = createResumeElement("p", content);

    section.appendChild(heading);

    section.appendChild(paragraph);

    preview.appendChild(section);

}


/* =====================================================
   RENDER RESUME PREVIEW
   ===================================================== */

function renderResumePreview() {

    const preview = document.getElementById("resumePreview");

    if (!preview) return;

    // Clear existing preview
    preview.replaceChildren();

    // Get user information
    const name = fieldValue("fullName");

    const headline = fieldValue("headline");

    const email = fieldValue("email");

    const phone = fieldValue("phone");

    const location = fieldValue("location");

    const summary = fieldValue("summary");

    const education = fieldValue("education");

    const skills = fieldValue("skills");

    const experience = fieldValue("experience");

    const projects = fieldValue("projects");

    const certifications = fieldValue("certifications");

    const signature = fieldValue("signatureName");


    // If all fields are empty, keep preview completely blank
    const hasContent = [
        name,
        headline,
        email,
        phone,
        location,
        summary,
        education,
        skills,
        experience,
        projects,
        certifications,
        signature
    ].some(Boolean);

    if (!hasContent) {
        return;
    }


    // Personal information header
    if (name || headline || email || phone || location) {

        const header = document.createElement("header");

        header.className = "resume-preview-header";

        if (name) {
            header.appendChild(
                createResumeElement("h1", name)
            );
        }

        if (headline) {
            header.appendChild(
                createResumeElement("p", headline, "preview-headline")
            );
        }

        const contact = [
            email,
            phone,
            location
        ].filter(Boolean).join("  •  ");

        if (contact) {
            header.appendChild(
                createResumeElement("p", contact, "preview-contact")
            );
        }

        preview.appendChild(header);
    }


    // Resume sections
    addResumeSection(preview, "Professional Summary", summary);

    addResumeSection(preview, "Education", education);

    addResumeSection(preview, "Experience", experience);

    addResumeSection(preview, "Projects", projects);

    addResumeSection(preview, "Certifications", certifications);


    // Skills section
    if (skills) {

        const section = document.createElement("section");

        section.className = "preview-section";

        section.appendChild(
            createResumeElement("h2", "Skills")
        );

        const skillList = document.createElement("div");

        skillList.className = "preview-skills";

        skills
            .split(/[\n,]+/)
            .map(skill => skill.trim())
            .filter(Boolean)
            .forEach(skill => {

                const chip = createResumeElement(
                    "span",
                    skill,
                    "preview-skill"
                );

                skillList.appendChild(chip);

            });

        section.appendChild(skillList);

        preview.appendChild(section);
    }


    // Signature section
    if (signature) {

        const section = document.createElement("section");

        section.className = "preview-section signature-section";

        section.appendChild(
            createResumeElement("p", "Signature")
        );

        const line = document.createElement("div");

        line.className = "signature-line";

        section.appendChild(line);

        section.appendChild(
            createResumeElement("strong", signature)
        );

        preview.appendChild(section);
    }

}


/* =====================================================
   DOWNLOAD RESUME AS PDF
   ===================================================== */

async function downloadResumePdf() {

    const preview = document.getElementById("resumePreview");

    const message = document.getElementById("builderMessage");

    const button = document.getElementById("downloadResumeButton");

    if (!preview) return;

    // Do not download an empty resume
    if (!preview.textContent.trim()) {

        if (message) {
            message.textContent = "Please enter your details before downloading your resume.";
        }

        return;
    }

    const printStyle = document.createElement("style");

    printStyle.id = "cosmosResumePrintStyle";

    printStyle.textContent = `

        @page {
            size: A4 portrait;
            margin: 12mm;
        }

        @media print {

            body * {
                visibility: hidden !important;
            }

            .site-header,
            .builder-intro,
            .builder-panel {
                display: none !important;
            }

            .builder-layout,
            .builder-columns,
            .resume-preview-wrap {
                display: contents !important;
            }

            #resumePreview,
            #resumePreview * {
                visibility: visible !important;
            }

            #resumePreview {
                display: block !important;
                position: static !important;
                width: 100% !important;
                min-height: 0 !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
                background: white !important;
                color: #202a3a !important;
                overflow: visible !important;
            }

            #resumePreview .preview-section {
                break-inside: avoid;
                page-break-inside: avoid;
            }
        }
    `;

    document.head.appendChild(printStyle);

    if (message) {
        message.textContent =
            "Choose Save as PDF in the print window to download your resume.";
    }

    const cleanup = () => printStyle.remove();

    window.addEventListener("afterprint", cleanup, { once: true });

    try {

        if (document.fonts?.ready) {
            await document.fonts.ready;
        }

        window.print();

    } catch (error) {

        console.error("Resume download error:", error);

        if (message) {
            message.textContent = "Unable to open the print window. Please try again.";
        }

        cleanup();

    } finally {

        if (button) {
            button.blur();
        }

        setTimeout(cleanup, 1500);
    }

}


/* =====================================================
   LINKEDIN JOB SEARCH
   ===================================================== */

function openLinkedInJobs() {

    const keywords = fieldValue("headline") || "jobs";

    const url =
        "https://www.linkedin.com/jobs/search/?keywords=" +
        encodeURIComponent(keywords);

    window.open(url, "_blank", "noopener,noreferrer");

}


/* =====================================================
   END OF RESUME BUILDER
   ===================================================== */
