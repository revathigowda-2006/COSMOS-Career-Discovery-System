
/* =========================================================
   COSMOS - CERTIFICATE GENERATION
   STEP 06
   Supports ALL registered departments
   Requires a passed test (>= 60%)
   Supabase integration
   ========================================================= */

document.addEventListener("DOMContentLoaded", initializeCertificate);


/* =====================================================
   MAIN INITIALIZATION
   ===================================================== */

async function initializeCertificate() {
    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const certificateArea = document.getElementById("certificateArea");

    if (!loading || !notEligible || !certificateArea) {
        console.error("COSMOS: Certificate HTML elements are missing.");
        alert("Please check certificate.html.");
        return;
    }

    loading.style.display = "block";
    notEligible.style.display = "none";
    certificateArea.style.display = "none";

    try {
        if (typeof requireCosmosStudent === "function") {
            const allowed = await requireCosmosStudent();

            if (allowed === false || allowed === null) {
                loading.style.display = "none";
                return;
            }
        }

        // Supports both synchronous and asynchronous helpers.
        const user = typeof getCurrentCosmosUser === "function"
            ? await getCurrentCosmosUser()
            : null;

        if (!user) {
            showCertificateMessage(
                "Please log in to your COSMOS student account.",
                "login.html",
                "Student Login →"
            );
            return;
        }

        const test = getSavedTestResult();
        const careerResult = getSavedCareerResult();
        const existingCertificate = getSavedCertificate();

        /* -----------------------------------------------
           TEST PASS VALIDATION
           ----------------------------------------------- */

        if (!test) {
            showCertificateMessage(
                "Please complete your department test before generating your certificate.",
                "test.html",
                "Take Department Test →"
            );
            return;
        }

        if (!hasPassedTechnicalTest(test)) {
            showCertificateMessage(
                `Your score is ${getTestPercentage(test)}%. You need at least 60% to receive your certificate.`,
                "test.html",
                "Retake Test →"
            );
            return;
        }

        /* -----------------------------------------------
           STUDENT DETAILS
           ----------------------------------------------- */

        const studentName =
            user.full_name ||
            user.fullName ||
            user.name ||
            user.username ||
            existingCertificate?.studentName ||
            "Student";

        // Read department from profile first, then test result.
        const department =
            getStudentDepartment(user, test) ||
            "Not specified";

        const career =
            careerResult?.career ||
            careerResult?.recommendedCareer ||
            careerResult?.title ||
            careerResult?.recommendation ||
            test.recommendedCareer ||
            existingCertificate?.career ||
            "Career Recommendation";

        const score = getTestPercentage(test);

        const certificateId =
            existingCertificate?.certificateId ||
            createCertificateId(user);

        const savedDate = existingCertificate?.issueDate
            ? new Date(existingCertificate.issueDate)
            : new Date();

        const issueDate = Number.isNaN(savedDate.getTime())
            ? new Date()
            : savedDate;

        const certificateData = {
            certificateId,
            certificateNumber: certificateId,
            studentName,
            department,
            career,
            score,
            issueDate: issueDate.toISOString(),
            status: "VALID"
        };

        /* -----------------------------------------------
           DISPLAY CERTIFICATE
           ----------------------------------------------- */

        setText("studentName", studentName);
        setText("certificateCareer", career);
        setText("certificateScore", `${score}%`);
        setText("certificateNumber", certificateId);
        setText("certificateDepartment", department);

        setText(
            "issueDate",
            issueDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "long",
                year: "numeric"
            })
        );

        /* -----------------------------------------------
           SAVE CERTIFICATE LOCALLY
           ----------------------------------------------- */

        try {
            localStorage.setItem(
                "cosmos_certificate",
                JSON.stringify(certificateData)
            );

            localStorage.setItem(
                "cosmos_certificate_completed",
                "completed"
            );
        } catch (error) {
            console.warn("Could not save certificate locally:", error);
        }

        /* -----------------------------------------------
           COMPLETE CERTIFICATE JOURNEY
           ----------------------------------------------- */

        safeCall(() => {
            if (typeof completeCertificateJourney === "function") {
                completeCertificateJourney();
            }

            if (typeof completeJourneyStep === "function") {
                completeJourneyStep("certificate");
            }
        }, null);

        /* -----------------------------------------------
           PRINT AND PDF BUTTONS
           ----------------------------------------------- */

        const printButton = document.getElementById("printButton");
        const downloadButton = document.getElementById("downloadButton");

        if (printButton) {
            printButton.onclick = () => window.print();
        }

        if (downloadButton) {
            downloadButton.onclick = downloadCertificate;
        }

        loading.style.display = "none";
        notEligible.style.display = "none";
        certificateArea.style.display = "block";

        /* -----------------------------------------------
           SAVE TO SUPABASE
           ----------------------------------------------- */

        await saveCertificateToDatabase(certificateData);

    } catch (error) {
        console.error("COSMOS certificate initialization error:", error);

        showCertificateMessage(
            "The certificate page encountered an error. Please refresh the page and try again.",
            "certificate.html",
            "Reload Certificate ↻"
        );

        const link = document.querySelector("#notEligible a");

        if (link) {
            link.onclick = event => {
                event.preventDefault();
                window.location.reload();
            };
        }
    }
}


/* =====================================================
   SAFE FUNCTION CALL
   ===================================================== */

function safeCall(callback, fallback) {
    try {
        return callback();
    } catch (error) {
        console.warn("COSMOS helper function error:", error);
        return fallback;
    }
}


/* =====================================================
   READ STORAGE VALUE
   ===================================================== */

function readStoredValue(key) {
    for (const storage of [localStorage, sessionStorage]) {
        try {
            const raw = storage.getItem(key);

            if (raw === null) continue;

            try {
                return JSON.parse(raw);
            } catch {
                return raw;
            }
        } catch (error) {
            console.warn(`Could not read ${key}:`, error);
        }
    }

    return null;
}


/* =====================================================
   READ TEST RESULT
   ===================================================== */

function getSavedTestResult() {
    if (typeof getCosmosSession === "function") {
        const result = safeCall(
            () => getCosmosSession("cosmos_test"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const possibleKeys = [
        "cosmos_test",
        "cosmos_test_result",
        "cosmosTestResult",
        "technicalTestResult"
    ];

    for (const key of possibleKeys) {
        const result = readStoredValue(key);

        if (result && typeof result === "object") {
            return result;
        }
    }

    return null;
}


/* =====================================================
   GET TEST PERCENTAGE
   ===================================================== */

function getTestPercentage(test) {
    if (!test || typeof test !== "object") {
        return 0;
    }

    const percentageFields = [
        "percentage",
        "scorePercentage",
        "percent",
        "resultPercentage",
        "finalPercentage",
        "percentageScore"
    ];

    for (const field of percentageFields) {
        const value = test[field];

        if (value !== undefined && value !== null && value !== "") {
            const percentage = Number(value);

            if (Number.isFinite(percentage)) {
                return Math.max(0, Math.min(100, percentage));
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
   PASS VALIDATION
   Minimum 60%
   ===================================================== */

function hasPassedTechnicalTest(test) {
    if (!test || typeof test !== "object") {
        return false;
    }

    if (test.passed === false || test.passed === "false") {
        return false;
    }

    return getTestPercentage(test) >= 60;
}


/* =====================================================
   GET SAVED CAREER RECOMMENDATION
   ===================================================== */

function getSavedCareerResult() {
    if (typeof getCosmosSession === "function") {
        const result = safeCall(
            () => getCosmosSession("cosmos_career"),
            null
        );

        if (result && typeof result === "object") {
            return result;
        }
    }

    const result = readStoredValue("cosmos_career");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =====================================================
   GET STUDENT DEPARTMENT
   Checks profile and test result
   ===================================================== */

function getStudentDepartment(user, test) {
    const savedProfiles = [
        readStoredValue("cosmosUser"),
        readStoredValue("cosmos_user"),
        readStoredValue("cosmos_student_profile"),
        readStoredValue("cosmosStudent"),
        readStoredValue("cosmos_student")
    ];

    const departmentFields = [
        "department",
        "department_name",
        "departmentName",
        "student_department",
        "selected_department",
        "course",
        "course_name",
        "program",
        "program_name",
        "degree",
        "degree_name",
        "stream",
        "major",
        "branch",
        "specialization",
        "field",
        "study_field",
        "academic_department"
    ];

    const sources = [
        user,
        ...savedProfiles,
        test
    ];

    for (const source of sources) {
        if (!source || typeof source !== "object") continue;

        for (const field of departmentFields) {
            const value = source[field];

            if (
                value !== undefined &&
                value !== null &&
                String(value).trim() !== ""
            ) {
                return String(value).trim();
            }
        }
    }

    return "Not specified";
}


/* =====================================================
   GET EXISTING CERTIFICATE
   ===================================================== */

function getSavedCertificate() {
    const result = readStoredValue("cosmos_certificate");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =====================================================
   SHOW ELIGIBILITY MESSAGE
   ===================================================== */

function showCertificateMessage(messageText, url, buttonText) {
    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const message = document.getElementById("notEligibleMessage");
    const certificateArea = document.getElementById("certificateArea");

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

    const link = notEligible?.querySelector("a");

    if (link) {
        link.href = url;
        link.textContent = buttonText;
    }

    console.info("COSMOS certificate:", messageText);
}


/* =====================================================
   DISPLAY TEXT SAFELY
   ===================================================== */

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = String(value ?? "");
    }
}


/* =====================================================
   CREATE UNIQUE CERTIFICATE ID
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

    return `COSMOS-${namePart}-${randomPart}`;
}


/* =====================================================
   DOWNLOAD CERTIFICATE AS PDF
   Requires html2pdf library
   ===================================================== */

async function downloadCertificate() {
    const certificateCard = document.querySelector(".certificate-card");
    const downloadButton = document.getElementById("downloadButton");

    if (!certificateCard) {
        alert("The certificate could not be found on this page.");
        return;
    }

    if (typeof html2pdf !== "function") {
        alert(
            "The PDF tool did not load. Check your internet connection and refresh the page."
        );
        return;
    }

    const studentName =
        document.getElementById("studentName")?.textContent.trim() ||
        "Student";

    const certificateId =
        document.getElementById("certificateNumber")?.textContent.trim() ||
        "Certificate";

    const safeName = `${studentName}-${certificateId}`
        .replace(/[^A-Za-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const filename = `COSMOS-Certificate-${safeName}.pdf`;

    const originalText =
        downloadButton?.textContent || "Download / Save PDF";

    if (downloadButton) {
        downloadButton.disabled = true;
        downloadButton.textContent = "Preparing PDF...";
    }

    try {
        const options = {
            margin: 6,
            image: {
                type: "jpeg",
                quality: 0.98
            },
            html2canvas: {
                scale: 2,
                useCORS: true,
                allowTaint: false,
                backgroundColor: "#ffffff"
            },
            jsPDF: {
                unit: "mm",
                format: "a4",
                orientation: "landscape"
            },
            pagebreak: {
                mode: ["avoid-all", "css", "legacy"]
            }
        };

        const pdfBlob = await html2pdf()
            .set(options)
            .from(certificateCard)
            .outputPdf("blob");

        if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
            throw new Error("The PDF file was empty.");
        }

        const downloadUrl = URL.createObjectURL(pdfBlob);
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = filename;
        link.style.display = "none";

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => {
            URL.revokeObjectURL(downloadUrl);
        }, 2000);

    } catch (error) {
        console.error("Certificate PDF download failed:", error);

        alert(
            "The PDF could not be created. Refresh the page and try again."
        );
    } finally {
        if (downloadButton) {
            downloadButton.disabled = false;
            downloadButton.textContent = originalText;
        }
    }
}


/* =====================================================
   SAVE CERTIFICATE TO SUPABASE
   Uses authenticated Supabase Auth UUID
   ===================================================== */

async function saveCertificateToDatabase(certificate) {
    try {
        if (typeof waitForSupabase !== "function") {
            console.warn("Supabase helper is unavailable.");
            return;
        }

        const supabase = await waitForSupabase();

        if (!supabase) {
            console.warn("Supabase client unavailable.");
            return;
        }

        // Get the verified Supabase Auth user.
        const { data, error: authError } =
            await supabase.auth.getUser();

        if (authError || !data?.user?.id) {
            console.warn(
                "Could not verify Supabase Auth user:",
                authError?.message || "No authenticated user."
            );
            return;
        }

        const authUser = data.user;

        const certificateRow = {
            certificate_id: certificate.certificateId,
            user_id: authUser.id,
            student_name: certificate.studentName,
            department: certificate.department,
            career: certificate.career,
            score: certificate.score,
            issue_date: certificate.issueDate,
            status: certificate.status
        };

        const { error } = await supabase
            .from("certificates")
            .upsert(
                certificateRow,
                {
                    onConflict: "certificate_id"
                }
            );

        if (error) {
            console.error(
                "Certificate database save failed:",
                error.message
            );
            return;
        }

        console.log("COSMOS certificate saved successfully.");

    } catch (error) {
        console.warn("Certificate database unavailable:", error);
    }
}
