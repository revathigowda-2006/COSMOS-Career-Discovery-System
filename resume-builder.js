```javascript
/* =====================================================
   COSMOS - PROFESSIONAL RESUME BUILDER
   PDF DOWNLOAD
   LINKEDIN JOB SEARCH
   ===================================================== */

document.addEventListener("DOMContentLoaded", initializeResumeBuilder);


/* =====================================================
   INITIALIZATION
   ===================================================== */

function initializeResumeBuilder() {

    const form = document.getElementById("resumeForm");

    const downloadButton =
        document.getElementById("downloadResumeButton");

    const linkedinButton =
        document.getElementById("linkedinJobsButton");

    if (form) {
        form.addEventListener("submit", function (event) {
            event.preventDefault();
        });
    }

    if (downloadButton) {
        downloadButton.addEventListener("click", downloadResumePdf);
    }

    if (linkedinButton) {
        linkedinButton.addEventListener("click", openLinkedInJobs);
    }

}


/* =====================================================
   GET FIELD VALUES
   ===================================================== */

function getValue(id) {

    const field = document.getElementById(id);

    return field ? field.value.trim() : "";

}


/* =====================================================
   SHOW MESSAGE
   ===================================================== */

function showBuilderMessage(message) {

    const messageElement =
        document.getElementById("builderMessage");

    if (messageElement) {
        messageElement.textContent = message;
    }

}


/* =====================================================
   HTML ESCAPING
   ===================================================== */

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, function (char) {

        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return characters[char];

    });

}


/* =====================================================
   CREATE RESUME SECTION
   ===================================================== */

function createResumeSection(title, content) {

    if (!content) {
        return "";
    }

    return `
        <section class="resume-section">

            <h2>${escapeHTML(title)}</h2>

            <p>${escapeHTML(content).replace(/\n/g, "<br>")}</p>

        </section>
    `;

}


/* =====================================================
   DOWNLOAD RESUME PDF
   ===================================================== */

function downloadResumePdf() {

    const name = getValue("resumeName");

    if (!name) {

        showBuilderMessage("Please enter your full name.");

        return;
    }

    showBuilderMessage("");

    const email = getValue("email");
    const phone = getValue("phone");
    const location = getValue("location");
    const headline = getValue("headline");

    const contact = [
        email,
        phone,
        location
    ].filter(Boolean).map(escapeHTML).join(" | ");

    /* EDUCATION */

    const education = [
        getValue("course"),
        getValue("college"),
        getValue("year"),
        getValue("grade")
    ].filter(Boolean).join("\n");


    /* SKILLS */

    const skills = [
        getValue("skills"),
        getValue("softSkills")
    ].filter(Boolean).join("\n");


    /* EXPERIENCE */

    const experience = [
        getValue("company"),
        getValue("role"),
        getValue("duration")
    ].filter(Boolean).join("\n");


    /* PROJECTS */

    const projects = [
        getValue("projectTitle"),
        getValue("technology"),
        getValue("projectDescription")
    ].filter(Boolean).join("\n");


    /* CERTIFICATIONS */

    const certifications = getValue("certificate");


    /* CREATE RESUME CONTENT */

    const resumeContent = [

        createResumeSection(
            "Professional Summary",
            getValue("summary")
        ),

        createResumeSection(
            "Education",
            education
        ),

        createResumeSection(
            "Skills",
            skills
        ),

        createResumeSection(
            "Work Experience",
            experience
        ),

        createResumeSection(
            "Projects",
            projects
        ),

        createResumeSection(
            "Certifications",
            certifications
        ),

        createResumeSection(
            "Signature",
            getValue("signatureName")
        )

    ].join("");


    /* OPEN PRINT WINDOW */

    const resumeWindow = window.open("", "_blank");

    if (!resumeWindow) {

        showBuilderMessage(
            "Please allow pop-ups in your browser to download the resume."
        );

        return;
    }


    /* COMPLETE RESUME HTML */

    resumeWindow.document.open();

    resumeWindow.document.write(`

        <!DOCTYPE html>

        <html lang="en">

        <head>

            <meta charset="UTF-8">

            <meta name="viewport"
                  content="width=device-width, initial-scale=1.0">

            <title>${escapeHTML(name)} - Resume</title>

            <style>

                @page {
                    size: A4 portrait;
                    margin: 15mm;
                }

                * {
                    box-sizing: border-box;
                }

                body {
                    margin: 0;
                    padding: 0;
                    font-family: Arial, sans-serif;
                    color: #263247;
                    background: #ffffff;
                    line-height: 1.6;
                }

                .resume-header {
                    background: #eaf4f7;
                    padding: 28px;
                    text-align: center;
                    border-bottom: 3px solid #6cc8d9;
                }

                .resume-header h1 {
                    margin: 0;
                    color: #172033;
                    font-size: 28px;
                }

                .resume-header h3 {
                    color: #16778d;
                    margin: 5px 0;
                }

                .resume-header p {
                    margin: 5px 0;
                    color: #53647b;
                    font-size: 13px;
                    overflow-wrap: anywhere;
                }

                .resume-content {
                    padding: 20px 5px;
                }

                .resume-section {
                    margin-bottom: 22px;
                    break-inside: avoid;
                    page-break-inside: avoid;
                }

                .resume-section h2 {
                    color: #16778d;
                    font-size: 16px;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                    border-bottom: 1px solid #d9e1ea;
                    padding-bottom: 6px;
                    margin-bottom: 10px;
                }

                .resume-section p {
                    margin: 0;
                    font-size: 14px;
                    white-space: normal;
                    overflow-wrap: anywhere;
                }

                @media print {

                    body {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }

                }

            </style>

        </head>

        <body>

            <header class="resume-header">

                <h1>${escapeHTML(name)}</h1>

                ${headline
                    ? `<h3>${escapeHTML(headline)}</h3>`
                    : ""}

                <p>${contact}</p>

            </header>

            <main class="resume-content">

                ${resumeContent}

            </main>

            <script>

                window.onload = function () {

                    window.print();

                };

            <\/script>

        </body>

        </html>

    `);

    resumeWindow.document.close();

}


/* =====================================================
   LINKEDIN JOB SEARCH
   ===================================================== */

function openLinkedInJobs() {

    const keywords = getValue("headline") || "jobs";

    const url =
        "https://www.linkedin.com/jobs/search/?keywords=" +
        encodeURIComponent(keywords);

    window.open(
        url,
        "_blank",
        "noopener,noreferrer"
    );

}
```
