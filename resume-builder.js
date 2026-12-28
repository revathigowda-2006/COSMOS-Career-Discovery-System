
/* =====================================================
   COSMOS - PROFESSIONAL RESUME BUILDER
   Empty Resume Template
   No Automatic COSMOS Analysis or Suggestions
   ===================================================== */

document.addEventListener("DOMContentLoaded", initializeResumeBuilder);


/* =====================================================
   INITIALIZE RESUME BUILDER
   ===================================================== */

function initializeResumeBuilder() {

    // Check student login
    if (
        typeof requireCosmosStudent === "function" &&
        !requireCosmosStudent()
    ) {
        return;
    }

    // Clear all resume fields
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

    fields.forEach(id => {
        setField(id, "");
    });

    // Clear all automatic messages
    const message = document.getElementById("builderMessage");

    if (message) {
        message.textContent = "";
    }

    // Update preview when users enter information
    document
        .querySelectorAll(".builder-panel input, .builder-panel textarea")
        .forEach(field => {
            field.addEventListener("input", renderResumePreview);
        });

    // Download resume button
    document
        .getElementById("downloadResumeButton")
        ?.addEventListener("click", downloadResumePdf);

    // LinkedIn jobs button
    document
        .getElementById("linkedinJobsButton")
        ?.addEventListener("click", openLinkedInJobs);

    // Display empty resume preview
    renderResumePreview();
}


/* =====================================================
   SET INPUT FIELD VALUES
   ===================================================== */

function setField(id, value) {

    const field = document.getElementById(id);

    if (field) {
        field.value = value || "";
    }
}


/* =====================================================
   GET INPUT FIELD VALUES
   ===================================================== */

function fieldValue(id) {

    return document.getElementById(id)?.value.trim() || "";
}


/* =====================================================
   UPDATE RESUME PREVIEW TEXT
   ===================================================== */

function setPreview(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value || "";
    }
}


/* =====================================================
   SHOW OR HIDE EMPTY SECTIONS
   ===================================================== */

function toggleSection(id, hasContent) {

    const section = document.getElementById(id);

    if (section) {
        section.hidden = !hasContent;
    }
}


/* =====================================================
   GENERATE LIVE RESUME PREVIEW
   ===================================================== */

function renderResumePreview() {

    // Personal information
    const name = fieldValue("fullName") || "Your Name";

    const headline = fieldValue("headline");

    const email = fieldValue("email");

    const phone = fieldValue("phone");

    const location = fieldValue("location");

    // Contact information
    const contact = [
        email,
        phone,
        location
    ]
        .filter(Boolean)
        .join("  •  ");

    // Resume sections
    const summary = fieldValue("summary");

    const education = fieldValue("education");

    const experience = fieldValue("experience");

    const projects = fieldValue("projects");

    const certifications = fieldValue("certifications");

    const signature = fieldValue("signatureName");

    // Skills
    const skills = fieldValue("skills")
        .split(/[\n,]+/)
        .map(item => item.trim())
        .filter(Boolean);

    // Update personal information
    setPreview("previewName", name);

    setPreview("previewHeadline", headline);

    setPreview("previewContact", contact);

    // Update resume sections
    setPreview("previewSummary", summary);

    setPreview("previewEducation", education);

    setPreview("previewExperience", experience);

    setPreview("previewProjects", projects);

    setPreview("previewCertifications", certifications);

    setPreview("previewSignature", signature);

    // Show sections only when information is entered
    toggleSection("summarySection", Boolean(summary));

    toggleSection("educationSection", Boolean(education));

    toggleSection("experienceSection", Boolean(experience));

    toggleSection("projectsSection", Boolean(projects));

    toggleSection("certificationsSection", Boolean(certifications));

    toggleSection("skillsSection", skills.length > 0);

    toggleSection("signatureSection", Boolean(signature));

    // Display skills
    const skillList = document.getElementById("previewSkills");

    if (skillList) {

        skillList.replaceChildren();

        skills.forEach(skill => {

            const chip = document.createElement("span");

            chip.className = "preview-skill";

            chip.textContent = skill;

            skillList.appendChild(chip);

        });
    }
}


/* =====================================================
   DOWNLOAD RESUME AS PDF
   ===================================================== */

async function downloadResumePdf() {

    const preview = document.getElementById("resumePreview");

    const button = document.getElementById("downloadResumeButton");

    const message = document.getElementById("builderMessage");

    if (!preview) {
        return;
    }

    // Print styling
    const printStyle = document.createElement("style");

    printStyle.id = "cosmosResumePrintStyle";

    printStyle.textContent = `

        @page {
            size: A4 portrait;
            margin: 12mm;
        }

        @media print {

            html,
            body {
                width: auto !important;
                min-height: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                overflow: visible !important;
            }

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
                position: static !important;
                display: block !important;
                width: 100% !important;
                min-height: 0 !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                border: 0 !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                overflow: visible !important;
                background: #ffffff !important;
                color: #202a3a !important;
                box-sizing: border-box !important;
            }

            #resumePreview [hidden] {
                display: none !important;
            }

            #resumePreview .preview-section {
                break-inside: avoid;
                page-break-inside: avoid;
            }

        }
    `;

    document.head.appendChild(printStyle);

    // Display download instructions
    if (message) {

        message.textContent =
            "In the print window, choose Save as PDF to save your resume.";

    }

    // Remove print styling after printing
    const cleanup = () => {

        printStyle.remove();

    };

    window.addEventListener("afterprint", cleanup, {
        once: true
    });

    try {

        // Wait for fonts
        if (document.fonts?.ready) {

            await document.fonts.ready;

        }

        // Open browser print window
        window.print();

    } catch (error) {

        console.error("Resume print failed:", error);

        if (message) {

            message.textContent =
                "Could not open print preview. Please try again.";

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

    window.open(
        url,
        "_blank",
        "noopener,noreferrer"
    );
}


/* =====================================================
   END OF RESUME BUILDER
   ===================================================== */
