
/* =====================================================
   COSMOS - CERTIFICATE GENERATION
   ===================================================== */

document.addEventListener("DOMContentLoaded", initializeCertificate);


/* =====================================================
   MAIN INITIALIZATION
   ===================================================== */

async function initializeCertificate() {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const certificateArea = document.getElementById("certificateArea");

    if (!loading || !notEligible || !certificateArea) {
        console.error("Certificate HTML elements are missing.");
        return;
    }

    loading.style.display = "block";
    notEligible.style.display = "none";
    certificateArea.style.display = "none";

    try {

        // Check student login

        if (typeof requireCosmosStudent === "function") {
            const allowed = requireCosmosStudent();

            if (allowed === false) {
                loading.style.display = "none";
                return;
            }
        }

        const user = safeCall(() =>
            typeof getCurrentCosmosUser === "function"
                ? getCurrentCosmosUser()
                : null
        , null);

        if (!user) {
            showMessage(
                "Please log in to your COSMOS account.",
                "login.html",
                "Student Login →"
            );
            return;
        }


        // Get saved information

        const test = getSavedTest();
        const career = getSavedCareer();

        const journey = safeCall(() =>
            typeof getJourneyStatus === "function"
                ? getJourneyStatus() || {}
                : {}
        , {});


        // Check whether test is completed
        // No 60% restriction

        if (!test || typeof test !== "object") {
            showMessage(
                "Please complete your technical assessment before generating your certificate.",
                "test.html",
                "Take Technical Test →"
            );
            return;
        }


        // Required stages
        // Discover page has been removed

        const stages = [
            {
                key: "assessment",
                label: "Career Assessment",
                url: "assessment.html"
            },
            {
                key: "resume",
                label: "Resume Analysis",
                url: "dashboard.html"
            },
            {
                key: "test",
                label: "Technical Test",
                url: "test.html"
            },
            {
                key: "career",
                label: "Career Recommendation",
                url: "careers.html"
            }
        ];

        const missing = stages.find(stage =>
            !isStageDone(
                stage.key,
                journey,
                test,
                career
            )
        );

        if (missing) {
            showMessage(
                "Please complete " + missing.label +
                " before generating your certificate.",
                missing.url,
                "Complete " + missing.label + " →"
            );
            return;
        }


        // Student profile

        const profile = readValue("cosmosUser") || {};

        const studentName =
            user.full_name ||
            user.fullName ||
            user.name ||
            profile.full_name ||
            profile.fullName ||
            profile.name ||
            "Student";


        // Department

        const department =
            user.department ||
            user.department_name ||
            user.departmentName ||
            user.course ||
            profile.department ||
            profile.department_name ||
            profile.departmentName ||
            profile.course ||
            "Not specified";


        // Career recommendation

        const recommendedCareer =
            career?.career ||
            career?.recommendedCareer ||
            career?.title ||
            career?.recommendation ||
            test?.recommendedCareer ||
            "Career Recommendation";


        // Test score

        const score = getPercentage(test);


        // Certificate ID

        const savedCertificate = getSavedCertificate();

        const certificateId =
            savedCertificate?.certificateId ||
            createCertificateId(user);


        // Issue date

        const issueDate = savedCertificate?.issueDate
            ? new Date(savedCertificate.issueDate)
            : new Date();

        const validDate = Number.isNaN(issueDate.getTime())
            ? new Date()
            : issueDate;


        // Certificate details

        const certificate = {
            certificateId: certificateId,
            studentName: studentName,
            department: department,
            career: recommendedCareer,
            score: score,
            issueDate: validDate.toISOString(),
            status: "VALID"
        };


        // Display certificate

        setText("studentName", studentName);
        setText("certificateDepartment", department);
        setText("certificateCareer", recommendedCareer);
        setText("certificateScore", score + "%");
        setText("certificateNumber", certificateId);

        setText(
            "issueDate",
            validDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "long",
                year: "numeric"
            })
        );


        // Save certificate locally

        try {
            localStorage.setItem(
                "cosmos_certificate",
                JSON.stringify(certificate)
            );

            if (typeof saveCosmosSession === "function") {
                saveCosmosSession(
                    "cosmos_certificate",
                    certificate
                );
            }
        } catch (error) {
            console.warn("Local certificate save failed:", error);
        }


        // Complete certificate journey

        safeCall(() => {
            if (typeof completeCertificateJourney === "function") {
                completeCertificateJourney();
            }

            if (typeof completeJourneyStep === "function") {
                completeJourneyStep("certificate");
            }
        }, null);


        // Print button

        const printButton = document.getElementById("printButton");

        if (printButton) {
            printButton.onclick = function () {
                window.print();
            };
        }


        // Download button

        const downloadButton = document.getElementById("downloadButton");

        if (downloadButton) {
            downloadButton.onclick = downloadCertificate;
        }


        // Display certificate

        loading.style.display = "none";
        notEligible.style.display = "none";
        certificateArea.style.display = "block";


        // Save to Supabase

        await saveCertificateToDatabase(certificate);

        console.log("COSMOS certificate generated successfully.");

    } catch (error) {

        console.error("Certificate generation error:", error);

        showMessage(
            "Something went wrong while generating your certificate. Please refresh the page and try again.",
            "certificate.html",
            "Reload Certificate ↻"
        );
    }
}


/* =====================================================
   SAFE FUNCTION
   ===================================================== */

function safeCall(callback, fallback) {
    try {
        return callback();
    } catch (error) {
        console.warn("COSMOS helper error:", error);
        return fallback;
    }
}


/* =====================================================
   READ LOCAL STORAGE AND SESSION STORAGE
   ===================================================== */

function readValue(key) {

    for (const storage of [localStorage, sessionStorage]) {

        try {
            const value = storage.getItem(key);

            if (value !== null) {
                try {
                    return JSON.parse(value);
                } catch {
                    return value;
                }
            }

        } catch (error) {
            console.warn("Storage read error:", error);
        }
    }

    return null;
}


/* =====================================================
   CHECK COMPLETION STATUS
   ===================================================== */

function isDone(value) {

    return (
        value === true ||
        value === "true" ||
        value === "completed" ||
        (
            value &&
            typeof value === "object" &&
            (
                value.completed === true ||
                value.completed === "true" ||
                value.completed === "completed" ||
                value.status === "completed"
            )
        )
    );
}


/* =====================================================
   CHECK REQUIRED JOURNEY STAGES
   ===================================================== */

function isStageDone(key, journey, test, career) {

    // Check journey status

    if (isDone(journey?.[key])) {
        return true;
    }


    // Check saved completion flags

    const flags = {

        assessment: [
            "cosmos_assessment",
            "cosmos_assessment_completed"
        ],

        resume: [
            "cosmos_resume_status",
            "cosmos_resume_completed"
        ],

        test: [
            "cosmos_test_completed",
            "cosmos_test_status"
        ],

        career: [
            "cosmos_career_completed"
        ]
    };

    const keys = flags[key] || [];

    for (const flag of keys) {
        if (isDone(readValue(flag))) {
            return true;
        }
    }


    // Resume analysis

    if (key === "resume") {

        const resume = readValue("cosmos_resume");

        if (
            resume &&
            typeof resume === "object" &&
            (
                resume.analysis != null ||
                resume.analyzedAt != null ||
                resume.career != null ||
                resume.skills != null
            )
        ) {
            return true;
        }

        if (typeof getCosmosSession === "function") {

            const savedResume = safeCall(
                () => getCosmosSession("cosmos_resume"),
                null
            );

            if (
                savedResume &&
                typeof savedResume === "object" &&
                (
                    savedResume.analysis != null ||
                    savedResume.analyzedAt != null ||
                    savedResume.career != null ||
                    savedResume.skills != null
                )
            ) {
                return true;
            }
        }

        return false;
    }


    // Technical test

    if (key === "test") {
        return Boolean(test && typeof test === "object");
    }


    // Career recommendation

    if (key === "career") {

        return Boolean(
            career &&
            typeof career === "object" &&
            (
                career.career ||
                career.recommendedCareer ||
                career.title ||
                career.recommendation
            )
        );
    }


    // Assessment completion

    if (key === "assessment") {
        return false;
    }

    return false;
}


/* =====================================================
   GET SAVED TEST RESULT
   ===================================================== */

function getSavedTest() {

    if (typeof getCosmosSession === "function") {

        const result = safeCall(
            () => getCosmosSession("cosmos_test"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const keys = [
        "cosmos_test",
        "cosmos_test_result",
        "cosmosTestResult",
        "technicalTestResult"
    ];

    for (const key of keys) {

        const result = readValue(key);

        if (result && typeof result === "object") {
            return result;
        }
    }

    return null;
}


/* =====================================================
   GET TEST PERCENTAGE
   ===================================================== */

function getPercentage(test) {

    if (!test || typeof test !== "object") {
        return 0;
    }

    const fields = [
        "percentage",
        "scorePercentage",
        "percent",
        "resultPercentage",
        "finalPercentage",
        "percentageScore"
    ];

    for (const field of fields) {

        const value = test[field];

        if (value !== undefined && value !== null && value !== "") {

            const number = Number(value);

            if (Number.isFinite(number)) {
                return Math.max(0, Math.min(100, number));
            }
        }
    }


    const score = Number(
        test.score ??
        test.marksObtained ??
        test.correctAnswers ??
        test.correctCount
    );

    const total = Number(
        test.totalQuestions ??
        test.total ??
        test.maxScore ??
        test.totalMarks ??
        test.questionCount
    );

    if (
        Number.isFinite(score) &&
        Number.isFinite(total) &&
        total > 0
    ) {
        return Math.max(
            0,
            Math.min(100, Math.round((score / total) * 100))
        );
    }

    return 0;
}


/* =====================================================
   GET SAVED CAREER RESULT
   ===================================================== */

function getSavedCareer() {

    if (typeof getCosmosSession === "function") {

        const result = safeCall(
            () => getCosmosSession("cosmos_career"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const result = readValue("cosmos_career");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =====================================================
   GET EXISTING CERTIFICATE
   ===================================================== */

function getSavedCertificate() {

    if (typeof getCosmosSession === "function") {

        const result = safeCall(
            () => getCosmosSession("cosmos_certificate"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const result = readValue("cosmos_certificate");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =====================================================
   DISPLAY MESSAGE
   ===================================================== */

function showMessage(messageText, url, buttonText) {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const message = document.getElementById("notEligibleMessage");
    const certificateArea = document.getElementById("certificateArea");
    const link = document.getElementById("nextStepButton");

    if (loading) {
        loading.style.display = "none";
    }

    if (certificateArea) {
        certificateArea.style.display = "none";
    }

    if (notEligible) {
        notEligible.style.display = "block";
    }

    if (message) {
        message.textContent = messageText;
    }

    if (link) {
        link.href = url;
        link.textContent = buttonText;
    }

    console.info("COSMOS:", messageText);
}


/* =====================================================
   SET HTML TEXT
   ===================================================== */

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = String(value ?? "");
    }
}


/* =====================================================
   CREATE CERTIFICATE ID
   ===================================================== */

function createCertificateId(user) {

    const username =
        user?.username ||
        user?.email ||
        user?.id ||
        user?.name ||
        "STUDENT";

    const namePart = String(username)
        .replace(/[^A-Za-z0-9]/g, "")
        .substring(0, 4)
        .toUpperCase() || "STUD";

    const randomPart = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();

    return "COSMOS-" + namePart + "-" + randomPart;
}


/* =====================================================
   DOWNLOAD CERTIFICATE PDF
   ===================================================== */

async function downloadCertificate() {

    const certificateCard = document.querySelector(".certificate-card");
    const downloadButton = document.getElementById("downloadButton");

    if (!certificateCard) {
        alert("Certificate not found.");
        return;
    }

    if (typeof html2pdf !== "function") {
        alert("PDF library not loaded. Please refresh the page.");
        return;
    }

    const studentName =
        document.getElementById("studentName")?.textContent.trim() ||
        "Student";

    const certificateId =
        document.getElementById("certificateNumber")?.textContent.trim() ||
        "Certificate";

    const filename = (
        "COSMOS-Certificate-" +
        studentName + "-" +
        certificateId
    ).replace(/[^A-Za-z0-9_-]+/g, "-") + ".pdf";

    const originalText = downloadButton?.textContent;

    if (downloadButton) {
        downloadButton.disabled = true;
        downloadButton.textContent = "Preparing PDF...";
    }

    try {

        const options = {
            margin: 6,

            filename: filename,

            image: {
                type: "jpeg",
                quality: 0.98
            },

            html2canvas: {
                scale: 2,
                useCORS: true,
                backgroundColor: "#ffffff"
            },

            jsPDF: {
                unit: "mm",
                format: "a4",
                orientation: "landscape"
            }
        };

        await html2pdf()
            .set(options)
            .from(certificateCard)
            .save();

    } catch (error) {

        console.error("PDF download error:", error);

        alert("Unable to download certificate. Please try again.");

    } finally {

        if (downloadButton) {
            downloadButton.disabled = false;
            downloadButton.textContent =
                originalText || "Download Certificate PDF";
        }
    }
}


/* =====================================================
   SAVE CERTIFICATE TO SUPABASE
   ===================================================== */

async function saveCertificateToDatabase(certificate) {

    try {

        const user = typeof getCurrentCosmosUser === "function"
            ? getCurrentCosmosUser()
            : null;

        if (!user?.id || typeof waitForSupabase !== "function") {
            console.warn("Supabase certificate save skipped.");
            return;
        }

        const supabase = await waitForSupabase();

        if (!supabase) {
            console.warn("Supabase client unavailable.");
            return;
        }

        const { error } = await supabase
            .from("certificates")
            .upsert(
                {
                    certificate_id: certificate.certificateId,
                    user_id: user.id,
                    student_name: certificate.studentName,
                    career: certificate.career,
                    score: certificate.score,
                    issue_date: certificate.issueDate,
                    status: certificate.status
                },
                {
                    onConflict: "certificate_id"
                }
            );

        if (error) {
            console.warn("Supabase save error:", error.message);
        } else {
            console.log("Certificate saved to Supabase.");
        }

    } catch (error) {
        console.warn("Supabase certificate save failed:", error);
    }
}
