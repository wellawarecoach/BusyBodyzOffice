const {
    app,
    BrowserWindow,
    ipcMain,
    dialog,
    clipboard,
    shell
} = require("electron");
const path = require("path");
const fs = require("fs");
const finance = require("./financial");
const { separateTestProfile } = require("./profile-path");

// Optional isolated profile for manual validation and copied test records.
if (process.env.BUSYBODYZ_TEST_PROFILE) {
    const profile = separateTestProfile(process.env.BUSYBODYZ_TEST_PROFILE, app.getPath('userData'));
    fs.mkdirSync(profile, { recursive: true });
    app.setPath('userData', profile);
}
function getSettingsFilePath() {
    return path.join(
        app.getPath("userData"),
        "busybodyz-settings.json"
    );
}

function readSettings() {
    const settingsPath = getSettingsFilePath();

    try {
        if (!fs.existsSync(settingsPath)) {
            return {};
        }

        const savedSettings = fs.readFileSync(
            settingsPath,
            "utf8"
        );

        return JSON.parse(savedSettings);
    } catch (error) {
        console.error("Unable to read settings:", error);
        return {};
    }
}

function writeSettings(settings) {
    const settingsPath = getSettingsFilePath();

    try {
        fs.writeFileSync(
            settingsPath,
            JSON.stringify(settings, null, 2),
            "utf8"
        );

        return true;
    } catch (error) {
        console.error("Unable to save settings:", error);
        return false;
    }
}
function getClientsFilePath() {
    return path.join(
        app.getPath("userData"),
        "busybodyz-clients.json"
    );
}

function readClients() {
    const clientsPath = getClientsFilePath();

    try {
        if (!fs.existsSync(clientsPath)) {
            return [];
        }

        const savedClients = fs.readFileSync(
            clientsPath,
            "utf8"
        );

        const clients = JSON.parse(savedClients);

        return Array.isArray(clients) ? clients : [];
    } catch (error) {
        console.error("Unable to read clients:", error);
        return [];
    }
}

function writeClients(clients) {
    const clientsPath = getClientsFilePath();

    try {
        fs.writeFileSync(
            clientsPath,
            JSON.stringify(clients, null, 2),
            "utf8"
        );

        return true;
    } catch (error) {
        console.error("Unable to save clients:", error);
        return false;
    }
}
function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        show: true,
        webPreferences: {
            preload: path.join(__dirname, "src", "preload.js"),
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    win.loadFile(path.join(__dirname, "index.html"));
}
ipcMain.handle("choose-invoice-folder", async () => {
    const result = await dialog.showOpenDialog({
        title: "Choose Client Invoices Folder",
        properties: ["openDirectory", "createDirectory"]
    });

    if (result.canceled || !result.filePaths.length) {
        return {
            success: false,
            canceled: true
        };
    }

    const folderPath = result.filePaths[0];
    const settings = readSettings();

    settings.invoiceFolder = folderPath;

    const saved = writeSettings(settings);

    return {
        success: saved,
        folderPath
    };
});

ipcMain.handle("get-invoice-folder", () => {
    const settings = readSettings();

    return {
        success: Boolean(settings.invoiceFolder),
        folderPath: settings.invoiceFolder || ""
    };
});
ipcMain.handle(
    "create-client-invoice-folder",
    (event, clientName) => {
        const cleanClientName = String(clientName || "")
            .trim()
            .replace(/[<>:"/\\|?*]/g, "");

        if (!cleanClientName) {
            return {
                success: false,
                message: "Enter a client name."
            };
        }

        const settings = readSettings();
        const invoiceFolder = settings.invoiceFolder;

        if (!invoiceFolder) {
            return {
                success: false,
                message: "Choose an invoice folder first."
            };
        }

        try {
            const clientFolderPath = path.join(
                invoiceFolder,
                cleanClientName
            );

            fs.mkdirSync(clientFolderPath, {
                recursive: true
            });

            return {
                success: true,
                folderPath: clientFolderPath,
                clientName: cleanClientName
            };
        } catch (error) {
            console.error(
                "Unable to create client folder:",
                error
            );

            return {
                success: false,
                message: "Unable to create the client folder."
            };
        }
    }
);
ipcMain.handle("get-clients", () => {
    try {
        const clients = readClients();

        return {
            success: true,
            clients
        };
    } catch (error) {
        console.error("Unable to retrieve clients:", error);

        return {
            success: false,
            clients: [],
            message: "Unable to retrieve clients."
        };
    }
});

ipcMain.handle("save-client", (event, clientData) => {
    const firstName = String(
        clientData?.firstName || ""
    ).trim();

    const lastName = String(
        clientData?.lastName || ""
    ).trim();

    const email = String(
        clientData?.email || ""
    ).trim();

    const phone = String(
        clientData?.phone || ""
    ).trim();

    if (!firstName || !lastName) {
        return {
            success: false,
            message: "First and last name are required."
        };
    }

    const clients = readClients();

    const duplicateClient = clients.find((client) => {
        return (
            client.firstName.toLowerCase() ===
            firstName.toLowerCase() &&
            client.lastName.toLowerCase() ===
            lastName.toLowerCase() &&
            client.email.toLowerCase() ===
            email.toLowerCase()
        );
    });

    if (duplicateClient) {
        return {
            success: false,
            message: "This client already exists."
        };
    }

    const client = {
        id: `client-${Date.now()}`,
        firstName,
        lastName,
        email,
        phone,
        createdAt: new Date().toISOString()
    };

    clients.push(client);

    const saved = writeClients(clients);

    if (!saved) {
        return {
            success: false,
            message: "Unable to save the client."
        };
    }

    return {
        success: true,
        client
    };
});
ipcMain.handle("update-client", async (event, clientData) => {
    try {
        if (!clientData || !clientData.id) {
            return {
                success: false,
                error: "A valid client ID is required.",
            };
        }

        const clients = readClients();

        const clientIndex = clients.findIndex(
            (client) => client.id === clientData.id
        );

        if (clientIndex === -1) {
            return {
                success: false,
                error: "Client not found.",
            };
        }

        const existingClient = clients[clientIndex];

        const updatedClient = {
            ...existingClient,

            firstName: String(clientData.firstName || "").trim(),
            lastName: String(clientData.lastName || "").trim(),
            email: String(clientData.email || "").trim(),
            phone: String(clientData.phone || "").trim(),

            updatedAt: new Date().toISOString(),
        };

        if (!updatedClient.firstName || !updatedClient.lastName) {
            return {
                success: false,
                error: "First name and last name are required.",
            };
        }

        clients[clientIndex] = updatedClient;

        const saved = writeClients(clients);

        if (!saved) {
            return {
                success: false,
                error: "Unable to save client changes.",
            };
        }

        return {
            success: true,
            client: updatedClient,
        };
    } catch (error) {
        console.error("Failed to update client:", error);

        return {
            success: false,
            error: "An unexpected error occurred while updating the client.",
        };
    }
});
ipcMain.handle("add-client-program", async (event, payload) => {
    try {
        const clientId = String(
            payload?.clientId || ""
        ).trim();

        const programData = payload?.program;

        if (!clientId) {
            return {
                success: false,
                error: "A valid client ID is required."
            };
        }

        if (!programData) {
            return {
                success: false,
                error: "Program information is required."
            };
        }

        const programName = String(
            programData.programName || ""
        ).trim();

        if (!programName) {
            return {
                success: false,
                error: "Program name is required."
            };
        }

        const clients = readClients();

        const clientIndex = clients.findIndex(
            (client) => client.id === clientId
        );

        if (clientIndex === -1) {
            return {
                success: false,
                error: "Client not found."
            };
        }

        const client = clients[clientIndex];

        const existingPrograms =
            Array.isArray(client.programs)
                ? client.programs
                : [];

        const program = {
            id: `program-${Date.now()}`,
            programName,
            programType: String(
                programData.programType || ""
            ).trim(),
            startDate: String(
                programData.startDate || ""
            ).trim(),
            endDate: String(
                programData.endDate || ""
            ).trim(),
            status: String(
                programData.status || "Active"
            ).trim(),
            notes: String(
                programData.notes || ""
            ).trim(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        const updatedClient = {
            ...client,
            programs: [
                ...existingPrograms,
                program
            ],
            updatedAt: new Date().toISOString()
        };

        clients[clientIndex] = updatedClient;

        const saved = writeClients(clients);

        if (!saved) {
            return {
                success: false,
                error: "Unable to save the program."
            };
        }

        return {
            success: true,
            client: updatedClient,
            program
        };
    } catch (error) {
        console.error(
            "Failed to add client program:",
            error
        );

        return {
            success: false,
            error: "An unexpected error occurred while saving the program."
        };
    }
});
ipcMain.handle("delete-client-program", async (event, payload) => {
    try {
        const clientId = String(
            payload?.clientId || ""
        ).trim();

        const programId = String(
            payload?.programId || ""
        ).trim();

        if (!clientId) {
            return {
                success: false,
                error: "A valid client ID is required."
            };
        }

        if (!programId) {
            return {
                success: false,
                error: "A valid program ID is required."
            };
        }

        const clients = readClients();

        const clientIndex = clients.findIndex(
            (client) => client.id === clientId
        );

        if (clientIndex === -1) {
            return {
                success: false,
                error: "Client not found."
            };
        }

        const client = clients[clientIndex];

        const existingPrograms =
            Array.isArray(client.programs)
                ? client.programs
                : [];

        const programExists =
            existingPrograms.some(
                (program) => program.id === programId
            );

        if (!programExists) {
            return {
                success: false,
                error: "Program not found."
            };
        }

        const updatedClient = {
            ...client,
            programs: existingPrograms.filter(
                (program) => program.id !== programId
            ),
            updatedAt: new Date().toISOString()
        };

        clients[clientIndex] = updatedClient;

        const saved = writeClients(clients);

        if (!saved) {
            return {
                success: false,
                error: "Unable to delete the program."
            };
        }

        return {
            success: true,
            client: updatedClient
        };
    } catch (error) {
        console.error(
            "Failed to delete client program:",
            error
        );

        return {
            success: false,
            error: "An unexpected error occurred while deleting the program."
        };
    }
});
ipcMain.handle("update-client-program", async (event, payload) => {
    try {
        const clientId = String(
            payload?.clientId || ""
        ).trim();

        const programId = String(
            payload?.programId || ""
        ).trim();

        const programData = payload?.program;

        if (!clientId) {
            return {
                success: false,
                error: "A valid client ID is required."
            };
        }

        if (!programId) {
            return {
                success: false,
                error: "A valid program ID is required."
            };
        }

        if (!programData) {
            return {
                success: false,
                error: "Program information is required."
            };
        }

        const programName = String(
            programData.programName || ""
        ).trim();

        if (!programName) {
            return {
                success: false,
                error: "Program name is required."
            };
        }

        const clients = readClients();

        const clientIndex = clients.findIndex(
            (client) => client.id === clientId
        );

        if (clientIndex === -1) {
            return {
                success: false,
                error: "Client not found."
            };
        }

        const client = clients[clientIndex];

        const programs =
            Array.isArray(client.programs)
                ? client.programs
                : [];

        const programIndex = programs.findIndex(
            (program) => program.id === programId
        );

        if (programIndex === -1) {
            return {
                success: false,
                error: "Program not found."
            };
        }

        const existingProgram =
            programs[programIndex];

        const updatedProgram = {
            ...existingProgram,
            programName,
            programType: String(
                programData.programType || ""
            ).trim(),
            startDate: String(
                programData.startDate || ""
            ).trim(),
            endDate: String(
                programData.endDate || ""
            ).trim(),
            status: String(
                programData.status || "Active"
            ).trim(),
            notes: String(
                programData.notes || ""
            ).trim(),
            updatedAt: new Date().toISOString()
        };

        const updatedPrograms = [
            ...programs
        ];

        updatedPrograms[programIndex] =
            updatedProgram;

        const updatedClient = {
            ...client,
            programs: updatedPrograms,
            updatedAt: new Date().toISOString()
        };

        clients[clientIndex] =
            updatedClient;

        const saved =
            writeClients(clients);

        if (!saved) {
            return {
                success: false,
                error: "Unable to update the program."
            };
        }

        return {
            success: true,
            client: updatedClient,
            program: updatedProgram
        };
    } catch (error) {
        console.error(
            "Failed to update client program:",
            error
        );

        return {
            success: false,
            error: "An unexpected error occurred while updating the program."
        };
    }
});
function validateAndNormalizeAssessmentTemplateQuestions(questions) {
    if (!Array.isArray(questions) || questions.length === 0) {
        return {
            success: false,
            code: "ASSESSMENT_TEMPLATE_REQUIRES_QUESTION",
            error: "Add at least one assessment question before saving the template."
        };
    }

    const supportedResponseTypes = new Set([
        "text",
        "number",
        "yes-no",
        "multiple-choice"
    ]);

    const normalizedQuestionTexts = new Set();
    const normalizedQuestions = [];

    for (let index = 0; index < questions.length; index += 1) {
        const question = questions[index];

        const questionText =
            typeof question === "string"
                ? question.trim()
                : String(
                    question?.text || ""
                ).trim();

        if (!questionText) {
            return {
                success: false,
                code: "INVALID_ASSESSMENT_QUESTION",
                error: "Question text is required."
            };
        }

        const normalizedQuestionText =
            questionText.toLowerCase();

        if (
            normalizedQuestionTexts.has(
                normalizedQuestionText
            )
        ) {
            return {
                success: false,
                code: "DUPLICATE_ASSESSMENT_QUESTION",
                error: "Assessment question text must be unique."
            };
        }

        normalizedQuestionTexts.add(
            normalizedQuestionText
        );

        const responseType =
            (
                typeof question === "object" &&
                question?.responseType
            )
                ? String(question.responseType).trim()
                : "text";

        if (!supportedResponseTypes.has(responseType)) {
            return {
                success: false,
                code: "INVALID_ASSESSMENT_RESPONSE_TYPE",
                error: "Assessment question response type is invalid."
            };
        }

        const options =
            (
                responseType === "multiple-choice" &&
                typeof question === "object" &&
                Array.isArray(question?.options)
            )
                ? question.options
                    .map((option) =>
                        String(option).trim()
                    )
                    .filter(Boolean)
                : [];

        if (
            responseType === "multiple-choice" &&
            options.length < 2
        ) {
            return {
                success: false,
                code: "INVALID_MULTIPLE_CHOICE_OPTIONS",
                error: "Multiple Choice questions require at least two options."
            };
        }

        if (responseType === "multiple-choice") {
            const normalizedOptions =
                options.map((option) =>
                    option.toLowerCase()
                );

            const hasDuplicateOptions =
                new Set(normalizedOptions).size !==
                normalizedOptions.length;

            if (hasDuplicateOptions) {
                return {
                    success: false,
                    code: "DUPLICATE_MULTIPLE_CHOICE_OPTION",
                    error: "Multiple Choice options must be unique."
                };
            }
        }

        normalizedQuestions.push({
            id:
                (
                    typeof question === "object" &&
                    question?.id
                )
                    ? String(question.id)
                    : `assessment-question-${Date.now()}-${index}`,
            text: questionText,
            instructions:
                typeof question === "object"
                    ? String(
                        question?.instructions || ""
                    ).trim()
                    : "",
            responseType,
            required:
                typeof question === "object"
                    ? Boolean(question?.required)
                    : false,
            options,
            order: index
        });
    }

    return {
        success: true,
        questions: normalizedQuestions
    };
}

ipcMain.handle("save-assessment-template", async (event, templateData) => {
    try {
        const templateName = String(
            templateData?.templateName || ""
        ).trim();

        if (!templateName) {
            return {
                success: false,
                error: "Template name is required."
            };
        }

        const templatesFilePath = path.join(
            app.getPath("userData"),
            "busybodyz-assessment-templates.json"
        );

        let templates = [];

        if (fs.existsSync(templatesFilePath)) {
            try {
                const fileContents = fs.readFileSync(
                    templatesFilePath,
                    "utf8"
                );

                templates = JSON.parse(fileContents);

                if (!Array.isArray(templates)) {
                    templates = [];
                }
            } catch (error) {
                console.error(
                    "Unable to read assessment templates:",
                    error
                );

                templates = [];
            }
        }

        const normalizedTemplateName =
            templateName.toLowerCase();

        const duplicateTemplate =
            templates.some((template) =>
                String(
                    template?.templateName || ""
                )
                    .trim()
                    .toLowerCase() ===
                normalizedTemplateName
            );

        if (duplicateTemplate) {
            return {
                success: false,
                code: "DUPLICATE_TEMPLATE_NAME",
                error: "An assessment template with this name already exists."
            };
        }

        const questionValidation =
            validateAndNormalizeAssessmentTemplateQuestions(
                templateData?.questions
            );

        if (!questionValidation.success) {
            return questionValidation;
        }

        const template = {
            id: `assessment-template-${Date.now()}`,
            templateName,
            category: String(
                templateData?.category || ""
            ).trim(),
            version: String(
                templateData?.version || "1.0"
            ).trim(),
            status: String(
                templateData?.status || "Active"
            ).trim(),
            description: String(
                templateData?.description || ""
            ).trim(),
            protocol: String(
                templateData?.protocol || ""
            ).trim(),
            questions: questionValidation.questions,
            createdAt: new Date().toISOString(),
        };

        templates.push(template);

        fs.writeFileSync(
            templatesFilePath,
            JSON.stringify(templates, null, 2),
            "utf8"
        );

        return {
            success: true,
            template
        };
    } catch (error) {
        console.error(
            "Failed to save assessment template:",
            error
        );

        return {
            success: false,
            error: "An unexpected error occurred while saving the assessment template."
        };
    }
});

ipcMain.handle("get-assessment-templates", async () => {
    try {
        const templatesFilePath = path.join(
            app.getPath("userData"),
            "busybodyz-assessment-templates.json"
        );

        if (!fs.existsSync(templatesFilePath)) {
            return {
                success: true,
                templates: []
            };
        }

        const fileContents = fs.readFileSync(
            templatesFilePath,
            "utf8"
        );

        const templates = JSON.parse(fileContents);

        if (!Array.isArray(templates)) {
            return {
                success: false,
                error: "Assessment template data is invalid."
            };
        }

        return {
            success: true,
            templates
        };
    } catch (error) {
        console.error(
            "Failed to load assessment templates:",
            error
        );

        return {
            success: false,
            error: "Unable to load assessment templates."
        };
    }
});

ipcMain.handle(
    "update-assessment-template",
    async (event, templateData) => {
        try {
            const templateId = String(
                templateData?.id || ""
            ).trim();

            const templateName = String(
                templateData?.templateName || ""
            ).trim();

            if (!templateId) {
                return {
                    success: false,
                    error: "Template ID is required."
                };
            }

            if (!templateName) {
                return {
                    success: false,
                    error: "Template name is required."
                };
            }

            const templatesFilePath = path.join(
                app.getPath("userData"),
                "busybodyz-assessment-templates.json"
            );

            if (!fs.existsSync(templatesFilePath)) {
                return {
                    success: false,
                    error: "Assessment template file was not found."
                };
            }

            const fileContents = fs.readFileSync(
                templatesFilePath,
                "utf8"
            );

            const templates = JSON.parse(fileContents);

            if (!Array.isArray(templates)) {
                return {
                    success: false,
                    error: "Assessment template data is invalid."
                };
            }

            const templateIndex =
                templates.findIndex(
                    (template) =>
                        template.id === templateId
                );

            if (templateIndex === -1) {
                return {
                    success: false,
                    error: "Assessment template was not found."
                };
            }

            const normalizedTemplateName =
                templateName.toLowerCase();

            const duplicateTemplate =
                templates.some(
                    (template, index) =>
                        index !== templateIndex &&
                        String(
                            template?.templateName || ""
                        )
                            .trim()
                            .toLowerCase() ===
                        normalizedTemplateName
                );

            if (duplicateTemplate) {
                return {
                    success: false,
                    code: "DUPLICATE_TEMPLATE_NAME",
                    error: "An assessment template with this name already exists."
                };
            }

            const questionValidation =
                validateAndNormalizeAssessmentTemplateQuestions(
                    templateData?.questions
                );

            if (!questionValidation.success) {
                return questionValidation;
            }

            const existingTemplate =
                templates[templateIndex];

            const updatedTemplate = {
                ...existingTemplate,
                templateName,
                category: String(
                    templateData?.category || ""
                ).trim(),
                version: String(
                    templateData?.version || "1.0"
                ).trim(),
                status: String(
                    templateData?.status || "Active"
                ).trim(),
                description: String(
                    templateData?.description || ""
                ).trim(),
                protocol: String(
                    templateData?.protocol || ""
                ).trim(),
                questions: questionValidation.questions,
                updatedAt: new Date().toISOString()
            };

            templates[templateIndex] =
                updatedTemplate;

            fs.writeFileSync(
                templatesFilePath,
                JSON.stringify(templates, null, 2),
                "utf8"
            );

            return {
                success: true,
                template: updatedTemplate
            };
        } catch (error) {
            console.error(
                "Failed to update assessment template:",
                error
            );

            return {
                success: false,
                error: "An unexpected error occurred while updating the assessment template."
            };
        }
    }
);
ipcMain.handle(
    "delete-assessment-template",
    async (event, templateId) => {
        try {
            const normalizedTemplateId = String(
                templateId || ""
            ).trim();

            if (!normalizedTemplateId) {
                return {
                    success: false,
                    error: "Template ID is required."
                };
            }

            const templatesFilePath = path.join(
                app.getPath("userData"),
                "busybodyz-assessment-templates.json"
            );

            if (!fs.existsSync(templatesFilePath)) {
                return {
                    success: false,
                    error: "Assessment template file was not found."
                };
            }

            const fileContents = fs.readFileSync(
                templatesFilePath,
                "utf8"
            );

            const templates = JSON.parse(fileContents);

            if (!Array.isArray(templates)) {
                return {
                    success: false,
                    error: "Assessment template data is invalid."
                };
            }

            const templateExists =
                templates.some(
                    (template) =>
                        template.id === normalizedTemplateId
                );

            if (!templateExists) {
                return {
                    success: false,
                    error: "Assessment template was not found."
                };
            }

            const updatedTemplates =
                templates.filter(
                    (template) =>
                        template.id !== normalizedTemplateId
                );

            fs.writeFileSync(
                templatesFilePath,
                JSON.stringify(updatedTemplates, null, 2),
                "utf8"
            );

            return {
                success: true
            };
        } catch (error) {
            console.error(
                "Failed to delete assessment template:",
                error
            );

            return {
                success: false,
                error: "An unexpected error occurred while deleting the assessment template."
            };
        }
    }
);
ipcMain.handle(
    "save-client-assessment",
    async (event, payload) => {
        try {
            const clientId = String(
                payload?.clientId || ""
            ).trim();

            const assessmentData =
                payload?.assessment;

            if (!clientId) {
                return {
                    success: false,
                    error: "A valid client ID is required."
                };
            }

            if (!assessmentData) {
                return {
                    success: false,
                    error: "Assessment information is required."
                };
            }

            const templateId = String(
                assessmentData.templateId || ""
            ).trim();

            const templateName = String(
                assessmentData.templateName || ""
            ).trim();

            if (!templateId) {
                return {
                    success: false,
                    error: "Assessment template ID is required."
                };
            }

            if (!templateName) {
                return {
                    success: false,
                    error: "Assessment template name is required."
                };
            }

            const questions =
                Array.isArray(
                    assessmentData.questions
                )
                    ? assessmentData.questions
                    : [];

            if (questions.length === 0) {
                return {
                    success: false,
                    error: "Assessment questions are required."
                };
            }

            const normalizedQuestions =
                questions.map(
                    (question, index) => ({
                        id: String(
                            question?.id ||
                            `assessment-question-${index}`
                        ),
                        text: String(
                            question?.text || ""
                        ).trim(),
                        instructions: String(
                            question?.instructions || ""
                        ).trim(),
                        responseType: String(
                            question?.responseType ||
                            "text"
                        ).trim(),
                        required:
                            Boolean(
                                question?.required
                            ),
                        options:
                            Array.isArray(
                                question?.options
                            )
                                ? question.options.map(
                                    (option) =>
                                        String(
                                            option
                                        ).trim()
                                )
                                : [],
                        response:
                            question?.response ===
                                null ||
                                question?.response ===
                                undefined
                                ? ""
                                : String(
                                    question.response
                                ).trim(),
                        order: index
                    })
                );

            const clients =
                readClients();

            const clientIndex =
                clients.findIndex(
                    (client) =>
                        client.id === clientId
                );

            if (clientIndex === -1) {
                return {
                    success: false,
                    error: "Client not found."
                };
            }

            const client =
                clients[clientIndex];

            const existingAssessments =
                Array.isArray(
                    client.assessments
                )
                    ? client.assessments
                    : [];

            const now =
                new Date().toISOString();

            const assessment = {
                id:
                    `assessment-${Date.now()}`,

                templateId,
                templateName,

                templateVersion: String(
                    assessmentData.templateVersion ||
                    "1.0"
                ).trim(),

                category: String(
                    assessmentData.category || ""
                ).trim(),

                description: String(
                    assessmentData.description || ""
                ).trim(),

                protocol: String(
                    assessmentData.protocol || ""
                ).trim(),

                status: String(
                    assessmentData.status ||
                    "Completed"
                ).trim(),

                assessmentType: String(
                    assessmentData.assessmentType ||
                    "Assessment"
                ).trim(),

                parentAssessmentId: String(
                    assessmentData.parentAssessmentId ||
                    ""
                ).trim(),

                baselineAssessmentId: String(
                    assessmentData.baselineAssessmentId ||
                    ""
                ).trim(),

                questions:
                    normalizedQuestions,

                createdAt: now,
                updatedAt: now
            };
            const updatedClient = {
                ...client,
                assessments: [
                    ...existingAssessments,
                    assessment
                ],
                updatedAt: now
            };

            clients[clientIndex] =
                updatedClient;

            const saved =
                writeClients(clients);

            if (!saved) {
                return {
                    success: false,
                    error: "Unable to save the assessment."
                };
            }

            return {
                success: true,
                client: updatedClient,
                assessment
            };
        } catch (error) {
            console.error(
                "Failed to save client assessment:",
                error
            );

            return {
                success: false,
                error: "An unexpected error occurred while saving the assessment."
            };
        }
    }
);
// Batch 15H.3C — Link independent assessments.

ipcMain.handle(
    "link-client-assessments",
    async (event, payload) => {
        try {
            const clientId = String(
                payload?.clientId || ""
            ).trim();

            const assessmentIds =
                payload?.assessmentIds;

            if (
                !clientId ||
                !Array.isArray(assessmentIds) ||
                assessmentIds.length < 2 ||
                new Set(assessmentIds).size !==
                assessmentIds.length
            ) {
                return {
                    success: false,
                    error:
                        "Select at least two distinct assessments."
                };
            }

            const clients = readClients();

            const clientIndex =
                clients.findIndex(
                    (client) =>
                        client.id === clientId
                );

            if (clientIndex === -1) {
                return {
                    success: false,
                    error: "Client not found."
                };
            }

            const client =
                clients[clientIndex];

            const assessments =
                Array.isArray(client.assessments)
                    ? client.assessments
                    : [];

            const selected =
                assessmentIds.map(
                    (id) =>
                        assessments.find(
                            (assessment) =>
                                assessment.id === id
                        )
                );

            if (
                selected.some(
                    (assessment) =>
                        !assessment
                )
            ) {
                return {
                    success: false,
                    error:
                        "One or more selected assessments were not found."
                };
            }

            // Only independent initial assessments
            // can be linked.

            if (
                selected.some(
                    (assessment) =>
                        assessment.assessmentType ===
                        "Reassessment"
                )
            ) {
                return {
                    success: false,
                    error:
                        "Existing reassessments cannot be linked using this tool."
                };
            }

            // Do not reorganize assessments
            // that already have linked records.

            const selectedIds =
                new Set(assessmentIds);

            const hasExistingLinks =
                assessments.some(
                    (assessment) =>
                        assessment.assessmentType ===
                        "Reassessment" &&
                        (
                            selectedIds.has(
                                assessment.parentAssessmentId
                            ) ||
                            selectedIds.has(
                                assessment.baselineAssessmentId
                            )
                        )
                );

            if (hasExistingLinks) {
                return {
                    success: false,
                    error:
                        "One or more selected assessments already belong to an assessment history."
                };
            }

            // All assessments must use the same template.

            const templateId =
                selected[0].templateId;

            if (
                !templateId ||
                !selected.every(
                    (assessment) =>
                        assessment.templateId ===
                        templateId
                )
            ) {
                return {
                    success: false,
                    error:
                        "Selected assessments must use the same template."
                };
            }

            // Verify question compatibility.

            const getQuestionStructure =
                (assessment) =>
                    (
                        Array.isArray(
                            assessment.questions
                        )
                            ? assessment.questions
                            : []
                    ).map(
                        (question) => ({
                            id: question.id || "",
                            text: question.text || "",
                            responseType:
                                question.responseType ||
                                "text",
                            options:
                                Array.isArray(
                                    question.options
                                )
                                    ? question.options
                                    : []
                        })
                    );

            const baselineStructure =
                JSON.stringify(
                    getQuestionStructure(
                        selected[0]
                    )
                );

            if (
                !selected.every(
                    (assessment) =>
                        JSON.stringify(
                            getQuestionStructure(
                                assessment
                            )
                        ) === baselineStructure
                )
            ) {
                return {
                    success: false,
                    error:
                        "Selected assessments have incompatible question structures."
                };
            }

            // Establish chronological order.

            if (
                selected.some(
                    (assessment) =>
                        !Number.isFinite(
                            Date.parse(
                                assessment.createdAt ||
                                ""
                            )
                        )
                )
            ) {
                return {
                    success: false,
                    error:
                        "One or more assessments have invalid dates."
                };
            }

            const ordered =
                [...selected].sort(
                    (a, b) =>
                        Date.parse(a.createdAt) -
                        Date.parse(b.createdAt)
                );

            const hasDuplicateTimestamps =
                ordered.some(
                    (assessment, index) =>
                        index > 0 &&
                        Date.parse(
                            assessment.createdAt
                        ) ===
                        Date.parse(
                            ordered[index - 1]
                                .createdAt
                        )
                );

            if (hasDuplicateTimestamps) {
                return {
                    success: false,
                    error:
                        "Assessment timestamps must be distinct before linking."
                };
            }

            // Build the linked history.
            // Preserve original responses, dates,
            // IDs, questions and template snapshots.

            const baseline =
                ordered[0];

            const updatedAssessments =
                assessments.map(
                    (assessment) => {
                        const position =
                            ordered.findIndex(
                                (item) =>
                                    item.id ===
                                    assessment.id
                            );

                        if (position <= 0) {
                            return assessment;
                        }

                        return {
                            ...assessment,

                            assessmentType:
                                "Reassessment",

                            baselineAssessmentId:
                                baseline.id,

                            parentAssessmentId:
                                ordered[
                                    position - 1
                                ].id
                        };
                    }
                );

            const updatedClient = {
                ...client,
                assessments:
                    updatedAssessments,
                updatedAt:
                    new Date().toISOString()
            };

            clients[clientIndex] =
                updatedClient;

            const saved =
                writeClients(clients);

            if (!saved) {
                return {
                    success: false,
                    error:
                        "Unable to save the linked assessment history."
                };
            }

            return {
                success: true,
                client: updatedClient,
                baselineAssessmentId:
                    baseline.id,
                linkedCount:
                    ordered.length
            };

        } catch (error) {
            console.error(
                "Unable to link client assessments:",
                error
            );

            return {
                success: false,
                error:
                    "An unexpected error occurred while linking assessments."
            };
        }
    }
);
// Batch 17A — Open a client's assessment folder.

ipcMain.handle(
    "open-client-assessment-folder",
    async (event, clientName) => {
        try {
            const cleanClientName = String(
                clientName || ""
            )
                .trim()
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "");

            if (
                !cleanClientName ||
                cleanClientName === "." ||
                cleanClientName === ".."
            ) {
                return {
                    success: false,
                    error: "A valid client name is required."
                };
            }

            const settings = readSettings();
            const invoiceFolder = settings.invoiceFolder;

            if (!invoiceFolder) {
                return {
                    success: false,
                    error: "Choose a client invoice folder first."
                };
            }

            const clientFolder = path.join(
                invoiceFolder,
                cleanClientName
            );

            const assessmentFolder = path.join(
                clientFolder,
                "Assessments"
            );

            fs.mkdirSync(assessmentFolder, {
                recursive: true
            });

            const openError = await shell.openPath(
                assessmentFolder
            );

            if (openError) {
                return {
                    success: false,
                    error: openError
                };
            }

            return {
                success: true,
                folderPath: assessmentFolder
            };

        } catch (error) {
            console.error(
                "Unable to open client assessment folder:",
                error
            );

            return {
                success: false,
                error:
                    error.message ||
                    "Unable to open the assessment folder."
            };
        }
    }
);
// Batch 17C.1 — Retrieve saved client assessment PDFs.

ipcMain.handle(
    "get-client-assessment-reports",
    async (event, clientName) => {
        try {
            const cleanClientName = String(
                clientName || ""
            )
                .trim()
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
                .replace(/[. ]+$/g, "");

            if (
                !cleanClientName ||
                cleanClientName === "." ||
                cleanClientName === ".."
            ) {
                return {
                    success: false,
                    error: "A valid client name is required."
                };
            }

            const settings = readSettings();
            const invoiceFolder = settings.invoiceFolder;

            if (!invoiceFolder) {
                return {
                    success: false,
                    error: "Choose a client invoice folder first."
                };
            }

            const assessmentFolder = path.join(
                invoiceFolder,
                cleanClientName,
                "Assessments"
            );

            if (!fs.existsSync(assessmentFolder)) {
                return {
                    success: true,
                    reports: []
                };
            }

            const reports = fs.readdirSync(
                assessmentFolder,
                { withFileTypes: true }
            )
                .filter(
                    (entry) =>
                        entry.isFile() &&
                        entry.name.toLowerCase().endsWith(".pdf")
                )
                .map((entry) => {
                    const filePath = path.join(
                        assessmentFolder,
                        entry.name
                    );

                    const stats = fs.statSync(filePath);

                    return {
                        fileName: entry.name,
                        modifiedAt:
                            stats.mtime.toISOString(),
                        sizeBytes: stats.size
                    };
                })
                .sort(
                    (a, b) =>
                        Date.parse(b.modifiedAt) -
                        Date.parse(a.modifiedAt)
                );

            return {
                success: true,
                reports
            };

        } catch (error) {
            console.error(
                "Unable to retrieve assessment reports:",
                error
            );

            return {
                success: false,
                error:
                    error.message ||
                    "Unable to retrieve assessment reports."
            };
        }
    }
);
// Batch 18B.1 — Move saved assessment PDF to Recycle Bin.

ipcMain.handle(
    "delete-client-assessment-report",
    async (event, payload = {}) => {
        try {
            const cleanClientName = String(
                payload.clientName || ""
            )
                .trim()
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
                .replace(/[. ]+$/g, "");

            const fileName = String(
                payload.fileName || ""
            );

            if (
                !cleanClientName ||
                cleanClientName === "." ||
                cleanClientName === ".."
            ) {
                return {
                    success: false,
                    error: "A valid client name is required."
                };
            }

            const isValidPdfName =
                fileName.length > 4 &&
                fileName.toLowerCase().endsWith(".pdf") &&
                fileName === path.basename(fileName) &&
                !/[<>:"/\\|?*\x00-\x1F]/.test(fileName) &&
                !/[. ]$/.test(fileName);

            if (!isValidPdfName) {
                return {
                    success: false,
                    error: "A valid PDF filename is required."
                };
            }

            const settings = readSettings();

            if (!settings.invoiceFolder) {
                return {
                    success: false,
                    error: "Choose a client invoice folder first."
                };
            }

            const assessmentFolder = path.join(
                settings.invoiceFolder,
                cleanClientName,
                "Assessments"
            );

            const filePath = path.join(
                assessmentFolder,
                fileName
            );

            if (
                !fs.existsSync(filePath) ||
                !fs.statSync(filePath).isFile()
            ) {
                return {
                    success: false,
                    error: "The selected PDF could not be found."
                };
            }

            // Electron's trashItem moves the file to
            // the operating system's Recycle Bin.

            await shell.trashItem(filePath);

            return {
                success: true,
                fileName
            };

        } catch (error) {
            console.error(
                "Unable to move assessment PDF to Recycle Bin:",
                error
            );

            return {
                success: false,
                error:
                    error.message ||
                    "Unable to move the PDF to the Recycle Bin."
            };
        }
    }
);
// Batch 18A.1 — Rename a saved client assessment PDF.

ipcMain.handle(
    "rename-client-assessment-report",
    async (event, payload = {}) => {
        try {
            const cleanClientName = String(
                payload.clientName || ""
            )
                .trim()
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
                .replace(/[. ]+$/g, "");

            const oldFileName = String(
                payload.fileName || ""
            );

            let newFileName = String(
                payload.newFileName || ""
            ).trim();

            if (
                !cleanClientName ||
                cleanClientName === "." ||
                cleanClientName === ".."
            ) {
                return {
                    success: false,
                    error: "A valid client name is required."
                };
            }

            const isValidPdfName = (name) =>
                name.length > 4 &&
                name.toLowerCase().endsWith(".pdf") &&
                name === path.basename(name) &&
                !/[<>:"/\\|?*\x00-\x1F]/.test(name) &&
                !/[. ]$/.test(name);

            if (!isValidPdfName(oldFileName)) {
                return {
                    success: false,
                    error: "Invalid existing PDF filename."
                };
            }

            if (
                newFileName &&
                !newFileName.toLowerCase().endsWith(".pdf")
            ) {
                newFileName += ".pdf";
            }

            if (!isValidPdfName(newFileName)) {
                return {
                    success: false,
                    error: "Enter a valid new PDF filename."
                };
            }

            const settings = readSettings();

            if (!settings.invoiceFolder) {
                return {
                    success: false,
                    error: "Choose a client invoice folder first."
                };
            }

            const assessmentFolder = path.join(
                settings.invoiceFolder,
                cleanClientName,
                "Assessments"
            );

            const oldPath = path.join(
                assessmentFolder,
                oldFileName
            );

            const newPath = path.join(
                assessmentFolder,
                newFileName
            );

            if (
                !fs.existsSync(oldPath) ||
                !fs.statSync(oldPath).isFile()
            ) {
                return {
                    success: false,
                    error: "The original PDF could not be found."
                };
            }

            if (
                oldFileName.toLowerCase() ===
                newFileName.toLowerCase()
            ) {
                return {
                    success: false,
                    error: "Choose a different filename."
                };
            }

            if (
                fs.readdirSync(assessmentFolder).some(
                    (name) =>
                        name.toLowerCase() ===
                        newFileName.toLowerCase()
                )
            ) {
                return {
                    success: false,
                    error: "A report with that filename already exists."
                };
            }

            fs.renameSync(oldPath, newPath);

            return {
                success: true,
                fileName: newFileName
            };

        } catch (error) {
            console.error(
                "Unable to rename assessment PDF:",
                error
            );

            return {
                success: false,
                error:
                    error.message ||
                    "Unable to rename the selected PDF."
            };
        }
    }
);
// Batch 17C.4 — Open a saved client assessment PDF.

ipcMain.handle(
    "open-client-assessment-report",
    async (event, payload = {}) => {
        try {
            const cleanClientName = String(
                payload.clientName || ""
            )
                .trim()
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
                .replace(/[. ]+$/g, "");

            const fileName = String(
                payload.fileName || ""
            );

            if (
                !cleanClientName ||
                cleanClientName === "." ||
                cleanClientName === ".."
            ) {
                return {
                    success: false,
                    error: "A valid client name is required."
                };
            }

            if (
                !fileName ||
                fileName !== path.basename(fileName) ||
                !fileName.toLowerCase().endsWith(".pdf")
            ) {
                return {
                    success: false,
                    error: "A valid PDF filename is required."
                };
            }

            const settings = readSettings();

            if (!settings.invoiceFolder) {
                return {
                    success: false,
                    error: "Choose a client invoice folder first."
                };
            }

            const assessmentFolder = path.join(
                settings.invoiceFolder,
                cleanClientName,
                "Assessments"
            );

            const filePath = path.join(
                assessmentFolder,
                fileName
            );

            if (
                !fs.existsSync(filePath) ||
                !fs.statSync(filePath).isFile()
            ) {
                return {
                    success: false,
                    error: "The selected PDF could not be found."
                };
            }

            const openError = await shell.openPath(
                filePath
            );

            if (openError) {
                return {
                    success: false,
                    error: openError
                };
            }

            return {
                success: true
            };

        } catch (error) {
            console.error(
                "Unable to open assessment PDF:",
                error
            );

            return {
                success: false,
                error:
                    error.message ||
                    "Unable to open the selected PDF."
            };
        }
    }
);
// Batch 16D.3B — Export isolated assessment report as PDF.

ipcMain.handle(
    "export-assessment-report-pdf",
    async (event, payload = {}) => {
        let reportWindow = null;

        try {
            const parentWindow =
                BrowserWindow.fromWebContents(event.sender);

            if (!parentWindow) {
                return {
                    success: false,
                    error: "Unable to identify the application window."
                };
            }

            const reportHtml = String(
                payload.reportHtml || ""
            ).trim();

            if (
                !reportHtml ||
                !reportHtml.includes("assessment-report")
            ) {
                return {
                    success: false,
                    error: "Assessment report content was not provided."
                };
            }

            const requestedName = String(
                payload.fileName ||
                "BusyBodyz-Assessment-Report.pdf"
            ).trim();

            const safeFileName = requestedName
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
                .replace(/\s+/g, " ");

            const finalFileName =
                safeFileName.toLowerCase().endsWith(".pdf")
                    ? safeFileName
                    : `${safeFileName}.pdf`;
            // Batch 17B — Default PDF location.

            let defaultSavePath = finalFileName;

            const clientName = String(
                payload.clientName || ""
            ).trim();

            const cleanClientName = clientName
                .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
                .replace(/[. ]+$/g, "");

            if (
                cleanClientName &&
                cleanClientName !== "." &&
                cleanClientName !== ".."
            ) {
                const settings = readSettings();

                const invoiceFolder =
                    settings.invoiceFolder;

                if (invoiceFolder) {
                    const assessmentFolder = path.join(
                        invoiceFolder,
                        cleanClientName,
                        "Assessments"
                    );

                    fs.mkdirSync(assessmentFolder, {
                        recursive: true
                    });

                    defaultSavePath = path.join(
                        assessmentFolder,
                        finalFileName
                    );
                }
            }
            const saveResult = await dialog.showSaveDialog(
                parentWindow,
                {
                    title: "Save Assessment Report",
                    defaultPath: defaultSavePath,
                    filters: [
                        {
                            name: "PDF Documents",
                            extensions: ["pdf"]
                        }
                    ]
                }
            );

            if (
                saveResult.canceled ||
                !saveResult.filePath
            ) {
                return {
                    success: false,
                    canceled: true
                };
            }

            reportWindow = new BrowserWindow({
                width: 1200,
                height: 900,
                show: false,
                webPreferences: {
                    nodeIntegration: false,
                    contextIsolation: true,
                    sandbox: true
                }
            });

            const documentHtml = `
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8">
                    <meta
                        http-equiv="Content-Security-Policy"
                        content="default-src 'none'; style-src 'unsafe-inline';"
                    >
                    <title>BusyBodyz Assessment Report</title>
                    <style>
    @page {
        size: A4 landscape;
        margin: 12mm;
    }

    html, body {
        margin: 0;
        padding: 0;
    }

    body {
        font-family: Arial, Helvetica, sans-serif;
        font-size: 13px;
        line-height: 1.45;
        color: #222;
        background: white;
    }

    .assessment-report {
        width: 100%;
        max-width: none;
        margin: 0;
        padding: 0;
        box-sizing: border-box;
    }

    .assessment-report h1,
    .assessment-report h2 {
        font-size: 20px;
        line-height: 1.3;
        margin: 0 0 12px;
    }

    .assessment-report h3 {
        font-size: 16px;
        margin: 18px 0 10px;
    }

    .assessment-report h4 {
        font-size: 14px;
        margin: 14px 0 8px;
    }

    .assessment-report p {
        margin: 5px 0;
    }

    button,
    .assessment-report-actions,
    .assessment-report-buttons,
    .form-actions,
    .button-row {
        display: none !important;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        margin: 12px 0 22px;
        font-size: 12px;
        line-height: 1.35;
        break-inside: avoid;
        page-break-inside: avoid;
    }

    thead {
        display: table-header-group;
    }

    th, td {
        border: 1px solid #aaa;
        padding: 7px 8px;
        text-align: left;
        vertical-align: top;
        overflow-wrap: anywhere;
    }

    th {
        background: #eee;
        font-weight: 700;
    }

    tr {
        break-inside: avoid;
        page-break-inside: avoid;
    }

    h1, h2, h3, h4 {
        break-after: avoid;
        page-break-after: avoid;
    }

    * {
        box-sizing: border-box;
    }
</style>
                </head>
                <body>
                    ${reportHtml}
                </body>
                </html>
            `;

            await reportWindow.loadURL(
                "data:text/html;charset=utf-8," +
                encodeURIComponent(documentHtml)
            );

            const pdfData =
                await reportWindow.webContents.printToPDF({
                    printBackground: true,
                    landscape: true,
                    pageSize: "A4",
                    margins: {
                        marginType: "custom",
                        top: 0.47,
                        bottom: 0.47,
                        left: 0.47,
                        right: 0.47
                    }
                });

            fs.writeFileSync(
                saveResult.filePath,
                pdfData
            );

            return {
                success: true,
                filePath: saveResult.filePath
            };

        } catch (error) {
            console.error(
                "Unable to export assessment report PDF:",
                error
            );

            return {
                success: false,
                error:
                    error.message ||
                    "Unable to export the assessment report."
            };

        } finally {
            if (
                reportWindow &&
                !reportWindow.isDestroyed()
            ) {
                reportWindow.close();
            }
        }
    }
);

// Batch 20 — service catalogue and agreed client pricing.
const serviceUuid = require("crypto").randomUUID;
const serviceCategories = ["Private studio", "Semi-private", "In-home", "Online", "Group", "Reset", "Other"];
const serviceUnits = ["Monthly", "Session", "Hourly", "Package"];
function serviceSeed() {
    const rows = [];
    for (const [category, prices] of [["Private studio", [520,1000,1430]], ["Semi-private", [260,500,715]], ["In-home", [520,1000,1430]]]) {
        prices.forEach((price,i) => rows.push({name: `${category} — ${i+1}× weekly`, category, unit:"Monthly", price, sessions:null, notes:category === "Semi-private" ? "Per person" : category === "In-home" ? "Travel billed separately" : ""}));
    }
    for (const [name,price] of [["Essential",230],["Momentum",270],["High Support",350]]) rows.push({name:`Online ${name}`,category:"Online",unit:"Monthly",price,sessions:null,notes:""});
    return rows.map((r,i)=>({...r,id:`seed-${i+1}`,active:true}));
}
function readServiceCatalogue() {
    const file = path.join(app.getPath("userData"), "busybodyz-services.json");
    if (!fs.existsSync(file)) return serviceSeed();
    const rows = JSON.parse(fs.readFileSync(file,"utf8"));
    if (!Array.isArray(rows)) throw new Error("Invalid service catalogue; existing file preserved.");
    return rows;
}
function serviceMoney(value) {
    if (value === "" || value == null || !Number.isFinite(Number(value)) || Number(value)<0 || Number(value)>1000000) throw new Error("Enter a valid non-negative price.");
    return Math.round(Number(value)*100)/100;
}
function serviceHandler(channel, fn) {
    ipcMain.handle(channel, (_event, data) => {
        try { return {success:true,...fn(data)}; }
        catch(error) { return {success:false,error:error.message}; }
    });
}
serviceHandler("bb20-list",()=>({services:readServiceCatalogue()}));
serviceHandler("bb20-save",data=>{
    const rows=readServiceCatalogue();
    const name=String(data.name||"").trim();
    if (!name || name.length>160 || !serviceCategories.includes(data.category) || !serviceUnits.includes(data.unit)) throw new Error("Enter a name, category and billing unit.");
    const index=rows.findIndex(r=>r.id===data.id);
    if(data.id && index<0) throw new Error("Service not found.");
    if(rows.some(r=>r.id!==data.id && r.name.toLowerCase()===name.toLowerCase())) throw new Error("Service name already exists.");
    const sessions=data.sessions===""||data.sessions==null?null:Number(data.sessions);
    if(sessions!==null && (!Number.isInteger(sessions)||sessions<1||sessions>10000)) throw new Error("Sessions must be a positive whole number.");
    const row={id:data.id||serviceUuid(),name,category:data.category,unit:data.unit,price:serviceMoney(data.price),sessions,notes:String(data.notes||"").slice(0,2000),active:data.active!==false};
    if(index<0) rows.push(row); else rows[index]=row;
    const file=path.join(app.getPath("userData"),"busybodyz-services.json");
    fs.writeFileSync(file+".tmp",JSON.stringify(rows,null,2),"utf8"); fs.renameSync(file+".tmp",file);
    return {services:rows};
});
function serviceClients() {
    const file=getClientsFilePath();
    const rows=fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,"utf8")) : [];
    if(!Array.isArray(rows)) throw new Error("Invalid client data; existing file preserved.");
    return rows;
}
serviceHandler("bb20-client-list",id=>{
    const client=serviceClients().find(c=>c.id===id);
    if(!client) throw new Error("Client not found.");
    return {assignments:client.serviceAssignments||[],services:readServiceCatalogue()};
});
serviceHandler("bb20-assign",data=>{
    const clients=serviceClients(); const client=clients.find(c=>c.id===data.clientId);
    if(!client) throw new Error("Client not found.");
    const rows=client.serviceAssignments||[];
    if(!Array.isArray(rows)) throw new Error("Invalid assignments.");
    const old=rows.find(r=>r.id===data.id);
    if(data.id&&!old) throw new Error("Assignment not found.");
    if(!["Active","Ended"].includes(data.status)) throw new Error("Invalid status.");
    const service=old||readServiceCatalogue().find(r=>r.id===data.serviceId&&r.active);
    if(!service) throw new Error("Choose an active service.");
    const date=String(data.startDate||"");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date) throw new Error("Choose a valid start date.");
    const row={id:old?.id||serviceUuid(),serviceId:old?.serviceId||service.id,name:service.name,category:service.category,unit:service.unit,sessions:service.sessions,price:serviceMoney(data.price),startDate:date,status:data.status,notes:String(data.notes||"").slice(0,2000)};
    if (old?.endDate) row.endDate = old.endDate;
    if (row.status === 'Ended' && old?.status !== 'Ended') row.endDate = localInvoiceDate();
    if (row.status === 'Active') delete row.endDate;
    if (row.unit === 'Package' && (!old || old.packageLedgerRequired)) row.packageLedgerRequired = true;
    client.serviceAssignments=old?rows.map(r=>r.id===old.id?row:r):[...rows,row];
    const file=getClientsFilePath(); fs.writeFileSync(file+".tmp",JSON.stringify(clients,null,2),"utf8"); fs.renameSync(file+".tmp",file);
    return {assignments:client.serviceAssignments};
});

// Batch 21 — invoice ledger. Amounts are stored as integer cents.
const invoiceFile=()=>path.join(app.getPath('userData'),'busybodyz-invoices.json');
function invoiceRead(){const f=invoiceFile();if(!fs.existsSync(f))return [];const r=JSON.parse(fs.readFileSync(f,'utf8'));if(!Array.isArray(r))throw Error('Invalid invoice ledger');return r;}
function invoiceWrite(rows){const f=invoiceFile();fs.writeFileSync(f+'.tmp',JSON.stringify(rows,null,2));fs.renameSync(f+'.tmp',f);}
function invoiceDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Invalid date');return v;}
function cents(v){return Math.round(serviceMoney(v)*100);}
serviceHandler('bb21-list',()=>({invoices:invoiceRead(),clients:serviceClients().map(c=>({id:c.id,name:[c.firstName,c.lastName].filter(Boolean).join(' '),assignments:c.serviceAssignments||[]}))}));
function localInvoiceDate() {
    const date = new Date();
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
        .map(value => String(value).padStart(2, '0')).join('-');
}

function invoiceTotals(items, discount, taxRate) {
    const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
    if (discount > subtotal || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
        throw Error('Invalid discount or tax');
    }
    const tax = Math.round((subtotal - discount) * taxRate / 100);
    return { subtotal, discount, taxRate, tax, total: subtotal - discount + tax };
}

serviceHandler('bb21-save', data => {
    const rows = invoiceRead();
    const old = rows.find(row => row.id === data.id);
    if (data.id && !old) throw Error('Invoice not found');
    if (old && old.status !== 'Draft') throw Error('Only drafts can be edited');
    const client = serviceClients().find(row => row.id === data.clientId);
    if (!client) throw Error('Choose a client');
    const linked = old?.billingKind;
    if (linked && old.clientId !== client.id) throw Error('Billing links require the original client.');
    const number = String(data.number || '').trim();
    if (!/^[A-Za-z0-9-]{1,40}$/.test(number) ||
        rows.some(row => row.id !== data.id && row.number.toLowerCase() === number.toLowerCase())) {
        throw Error('Enter a unique invoice number');
    }
    const date = invoiceDate(data.date);
    const due = invoiceDate(data.due);
    if (due < date) throw Error('Due date precedes invoice date');
    if (!Array.isArray(data.items) || !data.items.length || data.items.length > 200) throw Error('Add invoice items');
    const lockedItems = (old?.items || []).filter(item => item.billingLineId);
    const submittedLinks = data.items.filter(item => item.billingLineId);
    if (submittedLinks.length !== lockedItems.length ||
        lockedItems.some(item => submittedLinks.filter(input => input.billingLineId === item.billingLineId).length !== 1)) {
        throw Error('Keep every linked billing line on the draft. Void the draft to release its billing links.');
    }
    const items = data.items.map(input => {
        if (input.billingLineId) return lockedItems.find(item => item.billingLineId === input.billingLineId);
        const description = String(input.description || '').trim().slice(0, 500);
        const qty = Number(input.qty);
        const rate = cents(input.rate);
        if (!description || !Number.isFinite(qty) || qty <= 0 || qty > 10000) throw Error('Invalid invoice item');
        const assignmentId = input.assignmentId || null;
        const assignment = assignmentId && (client.serviceAssignments || []).find(row => row.id === assignmentId);
        if (assignmentId && !assignment) throw Error('Assignment not found');
        if (linked && assignmentId && lockedItems.some(item => item.assignmentId === assignmentId)) {
            throw Error('This agreement is already represented by a linked billing line.');
        }
        return { description, qty, rate, amount: Math.round(qty * rate), assignmentId, serviceId: assignment?.serviceId || null };
    });
    const row = {
        ...old, id: old?.id || serviceUuid(), number, clientId: client.id, clientName: finance.clientName(client),
        date, due, items, ...invoiceTotals(items, cents(data.discount), Number(data.taxRate)),
        status: data.issue ? 'Issued' : 'Draft', payments: [], notes: String(data.notes || '').slice(0, 2000)
    };
    if (data.issue) row.issuedDate = localInvoiceDate();
    finance.audit(row, data.issue ? 'Invoice issued' : old ? 'Draft updated' : 'Draft created', { total: row.total });
    invoiceWrite(old ? rows.map(item => item.id === old.id ? row : item) : [...rows, row]);
    return { invoice: row };
});

function paymentEntry(data, amount) {
    return { id: serviceUuid(), date: invoiceDate(data.date), amount,
        method: String(data.method || '').slice(0, 100), reference: String(data.reference || '').slice(0, 200) };
}

serviceHandler('bb21-payment', data => {
    const rows = invoiceRead();
    const row = rows.find(invoice => invoice.id === data.id);
    if (!row || row.status !== 'Issued') throw Error('Issue invoice first');
    const requestId = data.requestId && String(data.requestId).slice(0, 100);
    if (requestId && row.payments.some(payment => payment.requestId === requestId)) return { invoice: row };
    const amount = cents(data.amount);
    if (amount <= 0 || amount > row.total - finance.netPaid(row)) throw Error('Payment must be positive and not exceed balance');
    const payment = { ...paymentEntry(data, amount), requestId };
    row.payments.push(payment);
    finance.audit(row, 'Payment recorded', { paymentId: payment.id, amount });
    invoiceWrite(rows);
    return { invoice: row };
});
const invoiceEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const invoiceMoney=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
ipcMain.handle('bb21-pdf',async(_e,id)=>{let win;try{const r=invoiceRead().find(x=>x.id===id);if(!r)throw Error('Invoice not found');const e=invoiceEsc,m=invoiceMoney,paid=r.payments.reduce((s,p)=>s+p.amount,0);const html=`<!doctype html><meta charset="utf-8"><style>body{font:14px Arial;padding:36px}table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #ccc;text-align:left}h1{margin-bottom:0}</style><h1>BusyBodyz</h1><p>Energy & Performance Solutions</p><h2>${e(r.status==='Draft'?'DRAFT ':r.status==='Voided'?'VOIDED ':'')}Invoice ${e(r.number)}</h2><p>Bill to: ${e(r.clientName)}<br>Date: ${e(r.date)} · Due: ${e(r.due)}</p><table><tr><th>Description</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr>${r.items.map(i=>`<tr><td>${e(i.description)}</td><td>${Number(i.qty.toFixed(4))}</td><td>${m(i.rate)}</td><td>${m(i.amount)}</td></tr>`).join('')}</table><p>Subtotal: ${m(r.subtotal)}<br>Discount: ${m(r.discount)}<br>Tax (${r.taxRate}%): ${m(r.tax)}<br>Total: ${m(r.total)}<br>Paid: ${m(paid)}<br>Balance: ${m(r.status==='Voided'?0:r.total-paid)}</p><p>${e(r.notes)}</p>`;const result=await dialog.showSaveDialog({defaultPath:path.join(readSettings().invoiceFolder||app.getPath('documents'),`${r.status === "Voided" ? "Voided-" : ""}Invoice-${r.number}.pdf`),filters:[{name:'PDF',extensions:['pdf']}]});if(result.canceled)return {success:true,canceled:true};win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));fs.writeFileSync(result.filePath,await win.webContents.printToPDF({pageSize:'Letter',printBackground:true}));return {success:true,filePath:result.filePath};}catch(e){return {success:false,error:e.message};}finally{if(win&&!win.isDestroyed())win.destroy();}});

if (app.requestSingleInstanceLock()) app.whenReady().then(startWithRecovery);
else app.quit();

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});

// Batch 21F: restore keyboard focus only in the requesting active window.
ipcMain.handle("bb21-restore-focus", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed() || !win.isFocused()) return false;
    event.sender.focus();
    return true;
});

// Batch 22 — permanent deletion with server-side dependency checks.
function deletionInvoiceItems(){
    return invoiceRead().flatMap(r=>{
        if(!Array.isArray(r.items)) throw Error("Invalid invoice items; deletion blocked.");
        return r.packagePurchase ? [...r.items, r.packagePurchase] : r.items;
    });
}
serviceHandler("bb22-delete-service",data=>{
    const rows=readServiceCatalogue(), id=data?.id;
    if(!rows.some(r=>r.id===id)) throw Error("Service not found.");
    const clients=serviceClients();
    if(clients.some(c=>(c.serviceAssignments||[]).some(a=>a.serviceId===id))) throw Error("Service has client assignments. Archive it or remove unused assignments first.");
    if(deletionInvoiceItems().some(i=>i.serviceId===id)) throw Error("Service is linked to an invoice. Archive it instead.");
    const services=rows.filter(r=>r.id!==id), file=path.join(app.getPath("userData"),"busybodyz-services.json");
    fs.writeFileSync(file+".tmp",JSON.stringify(services,null,2),"utf8");fs.renameSync(file+".tmp",file);
    return {services};
});
serviceHandler("bb22-delete-assignment",data=>{
    const clients=serviceClients(),client=clients.find(c=>c.id===data?.clientId),id=data?.id;
    if(!client) throw Error("Client not found.");
    const rows=client.serviceAssignments||[];
    if(!rows.some(r=>r.id===id)) throw Error("Assignment not found.");
    if(deletionInvoiceItems().some(i=>i.assignmentId===id)) throw Error("Assignment is linked to an invoice (including drafts). End it instead.");
    if(calendarRead().some(r=>r.participants.some(p=>p.clientId===data.clientId&&p.assignmentId===id)))throw Error("Assignment is linked to an appointment. End it instead.");
    client.serviceAssignments=rows.filter(r=>r.id!==id);
    const file=getClientsFilePath();fs.writeFileSync(file+".tmp",JSON.stringify(clients,null,2),"utf8");fs.renameSync(file+".tmp",file);
    return {assignments:client.serviceAssignments};
});

// Batch 23 — local calendar, independent of billing.
const calendarFile=()=>path.join(app.getPath('userData'),'busybodyz-appointments.json');
function calendarRead(){const f=calendarFile();if(!fs.existsSync(f))return [];const rows=JSON.parse(fs.readFileSync(f,'utf8'));if(!Array.isArray(rows))throw Error('Invalid appointment data; file preserved.');return rows;}
function calendarWrite(rows){const f=calendarFile();fs.writeFileSync(f+'.tmp',JSON.stringify(rows,null,2));fs.renameSync(f+'.tmp',f);}
const calendarStatuses=['Scheduled','Completed','Cancelled','Rescheduled','No-show'];
function calendarDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
function calendarMinutes(s){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Choose a valid time.');return Number(s.slice(0,2))*60+Number(s.slice(3));}
serviceHandler('bb23-list',()=>({appointments:calendarRead()}));
serviceHandler('bb23-save',d=>{
 const rows=calendarRead(),old=rows.find(r=>r.id===d.id);if(d.id&&!old)throw Error('Appointment not found.');
 const title=String(d.title||'').trim(),date=String(d.date||''),start=String(d.start||''),duration=Number(d.duration),type=d.type,status=d.status;
 if(!title||title.length>160||!calendarDate(date)||!Number.isInteger(duration)||duration<5||duration>720||calendarMinutes(start)+duration>1440||!['Private','Semi-private','Group','Other'].includes(type)||!calendarStatuses.includes(status))throw Error('Check title, date, time, duration and status. Appointments must end by midnight.');
 const clients=readClients(),ids=[...new Set(Array.isArray(d.clientIds)?d.clientIds:[])];
 if(ids.length>100||ids.some(id=>!clients.some(c=>c.id===id))||type==='Private'&&ids.length!==1||type==='Semi-private'&&ids.length!==2||type==='Group'&&ids.length<2)throw Error('Choose the appropriate number of clients.');
 const participants=ids.map(id=>{const c=clients.find(c=>c.id===id),aid=d.assignments?.[id]||'',prior=old?.participants.find(p=>p.clientId===id),a=(c.serviceAssignments||[]).find(x=>x.id===aid&&(x.status==='Active'||prior?.assignmentId===aid));if(aid&&!a&&prior?.assignmentId!==aid)throw Error('Choose an active assignment.');return {clientId:id,name:[c.firstName,c.lastName].filter(Boolean).join(' '),assignmentId:aid,serviceId:a?.serviceId||prior?.serviceId||'',serviceName:a?.name||(aid?prior?.serviceName:'')||''};});
 const linkedSessions = old && duration !== old.duration ? finance.sessionLinks(invoiceRead()) : null;
 if (linkedSessions && (old.attendance || []).some(entry =>
     linkedSessions.has(finance.sessionKey(old.id, entry.clientId)))) {
     throw Error('Duration is protected while attendance is linked to an invoice.');
 }
 if(old?.attendance?.length && (date!==old.date || status!==old.status || JSON.stringify(participants.map(p=>[p.clientId,p.assignmentId]))!==JSON.stringify(old.participants.map(p=>[p.clientId,p.assignmentId]))))throw Error('Attendance recorded: date, status and participants are protected.');
 const count=old?1:Number(d.count||1),interval=Number(d.interval||7);if(!Number.isInteger(count)||count<1||count>52||![1,7,14,28].includes(interval))throw Error('Invalid recurrence.');
 const seriesId=old?.seriesId||(count>1?serviceUuid():'');const additions=[];
 for(let i=0;i<count;i++){const day=new Date(date+'T00:00:00Z');day.setUTCDate(day.getUTCDate()+i*interval);const dayString=day.toISOString().slice(0,10);const row={id:old?.id||serviceUuid(),seriesId,attendance:old?.attendance||[],financialAudit:old?.financialAudit||[],title,date:dayString,start,duration,type,status,participants,location:String(d.location||'').slice(0,300),notes:String(d.notes||'').slice(0,2000)};
 const conflict=[...rows,...additions].find(x=>x.id!==row.id&&x.date===row.date&&!['Cancelled','Rescheduled'].includes(x.status)&&!['Cancelled','Rescheduled'].includes(row.status)&&calendarMinutes(x.start)<calendarMinutes(start)+duration&&calendarMinutes(start)<calendarMinutes(x.start)+x.duration);if(conflict)throw Error('Scheduling conflict on '+dayString+' with '+conflict.title+' at '+conflict.start+'. No changes saved.');additions.push(row);}
 const next=[...rows.filter(x=>x.id!==d.id),...additions];calendarWrite(next);return {appointments:next};
});
serviceHandler('bb23-delete',id=>{const rows=calendarRead(),r=rows.find(x=>x.id===id);if(!r)throw Error('Appointment not found.');if(r.attendance?.length)throw Error('Appointment has attendance history.');if(r.status==='Completed')throw Error('Completed appointments are retained for history.');const next=rows.filter(x=>x.id!==id);calendarWrite(next);return {appointments:next};});

// Batch 24: attendance lives with the appointment; balances are derived, never decremented twice.
const attendanceOptions=['Attended','Absent','No-show','Late cancellation','Cancelled','Rescheduled'];
function sessionHistory(rows,clientId){return rows.flatMap(r=>(r.attendance||[]).filter(p=>p.clientId===clientId).map(p=>({...p,appointmentId:r.id,date:r.date,title:r.title}))).sort((a,b)=>b.date.localeCompare(a.date));}
serviceHandler('bb24-history', id => {
    const appointments = calendarRead();
    const client = serviceClients().find(row => row.id === id);
    const invoices = invoiceRead();
    const packages = (client?.serviceAssignments || []).filter(row => row.unit === 'Package')
        .map(assignment => ({
            id: assignment.id, cycles: finance.packageCycles(invoices, appointments, client, assignment),
            paidInvoiceCandidates: invoices.filter(invoice => packageInvoiceCandidate(invoice, client.id, assignment))
                .map(invoice => ({ id: invoice.id, number: invoice.number, date: invoice.date,
                    description: invoice.items[0].description, total: invoice.total }))
        }));
    const history = sessionHistory(appointments, id);
    const month = localInvoiceDate().slice(0, 7);
    const pending = appointments.filter(row => row.status === 'Completed' &&
        !(row.attendance || []).some(entry => entry.clientId === id))
        .flatMap(row => row.participants.filter(participant => participant.clientId === id));
    const serviceCounts = (client?.serviceAssignments || []).map(assignment => {
        const entries = history.filter(entry => entry.assignmentId === assignment.id);
        const attended = entries.filter(entry => entry.outcome === 'Attended');
        const chargeable = entries.filter(entry => entry.chargeable);
        return {
            id: assignment.id, attended: attended.length, chargeable: chargeable.length,
            attendedThisMonth: attended.filter(entry => entry.date.startsWith(month)).length,
            chargeableThisMonth: chargeable.filter(entry => entry.date.startsWith(month)).length,
            pending: pending.filter(entry => entry.assignmentId === assignment.id).length
        };
    });
    const serviceInvoices = invoices.filter(invoice => invoice.clientId === id).map(invoice => {
        const paid = finance.netPaid(invoice);
        const status = invoice.status !== 'Issued' ? invoice.status :
            paid >= invoice.total ? 'Paid in full' : paid > 0 ? 'Partially paid' : 'Unpaid';
        return {
            number: invoice.number, date: invoice.date, billingPeriod: invoice.billingPeriod,
            assignmentIds: [...new Set([...invoice.items.map(item => item.assignmentId), invoice.packagePurchase?.assignmentId].filter(Boolean))],
            packageAssignmentId: invoice.packagePurchase?.assignmentId,
            status
        };
    }).sort((first, second) => second.date.localeCompare(first.date));
    return { history, packages, serviceCounts, serviceInvoices };
});
serviceHandler('bb24-attendance',d=>{
 const rows=calendarRead(),r=rows.find(x=>x.id===d.id);if(!r)throw Error('Appointment not found.');
 if(!['Completed','Cancelled','No-show','Rescheduled'].includes(r.status))throw Error('Set appointment outcome before recording attendance.');
 if(!Array.isArray(d.entries)||d.entries.length!==r.participants.length||new Set(d.entries.map(x=>x.clientId)).size!==r.participants.length)throw Error('Record each participant once.');
 const clients = serviceClients();
 const invoices = invoiceRead();
 const links = finance.sessionLinks(invoices);
 const entries = r.participants.map(participant => {
     const entry = d.entries.find(item => item.clientId === participant.clientId);
     const prior = r.attendance?.find(item => item.clientId === participant.clientId);
     if (!entry || !attendanceOptions.includes(entry.outcome) || typeof entry.chargeable !== 'boolean') {
         throw Error('Choose attendance for each participant.');
     }
     const assignmentId = entry.assignmentId ?? participant.assignmentId;
     const unchanged = prior && prior.outcome === entry.outcome && prior.chargeable === entry.chargeable &&
         prior.assignmentId === assignmentId;
     if (unchanged) return prior;
     if (prior?.chargeable && finance.live(invoices).some(invoice => invoice.clientId === participant.clientId &&
         invoice.billingPeriod === r.date.slice(0, 7) &&
         invoice.items.some(item => item.assignmentId === prior.assignmentId))) {
         throw Error('Attendance is linked to a monthly invoice for ' + participant.name + '.');
     }
     if (links.has(finance.sessionKey(r.id, participant.clientId))) {
         throw Error('Attendance is linked to an invoice for ' + participant.name + '.');
     }
     if (entry.chargeable && ['Cancelled','Rescheduled','Absent'].includes(entry.outcome)) {
         throw Error('This outcome cannot be chargeable.');
     }
     if (r.status !== 'Completed' && entry.outcome === 'Attended') throw Error('Attended requires a completed appointment.');
     const client = clients.find(item => item.id === participant.clientId);
     const assignment = (client?.serviceAssignments || []).find(item => item.id === assignmentId);
     if (assignmentId && !assignment) throw Error('Assigned service missing.');
     if (entry.chargeable && !assignment) throw Error('Choose an assigned service for ' + participant.name + '.');
     if (assignmentId !== participant.assignmentId && assignment?.status !== 'Active') {
         throw Error('Choose an active assignment for correction.');
     }
     if (assignment && assignment.startDate > r.date) throw Error('Assignment starts after appointment date.');
     let capacity = assignment?.unit === 'Package' ? assignment.sessions : null;
     if (assignment?.unit === 'Package' && (!Number.isInteger(capacity) || capacity < 1)) {
         throw Error('Invalid package capacity.');
     }
     let packageCycleId = null;
     const used = assignment?.unit === 'Package' && entry.chargeable ? 1 : 0;
     if (used) {
         const cycles = finance.packageCycles(invoices, rows, client, assignment);
         const eligible = cycles.filter(cycle => cycle.eligible && cycle.date <= r.date &&
             cycle.used - (prior?.assignmentId === assignmentId && (prior.packageCycleId || null) === cycle.id ? prior.used : 0) < cycle.capacity);
         const cycle = eligible.find(item => prior?.used && prior.assignmentId === assignmentId &&
             item.id === (prior.packageCycleId || null)) || eligible.sort((a,b) => a.date.localeCompare(b.date))[0];
         if (!cycle) throw Error('Package exhausted or no paid package available for ' + participant.name + '.');
         capacity = cycle.capacity;
         packageCycleId = cycle.id;
     }
     const sameAgreement = prior?.assignmentId === assignmentId;
     return { ...participant, assignmentId, serviceId: assignment?.serviceId || '', serviceName: assignment?.name || '',
         outcome: entry.outcome, chargeable: entry.chargeable, capacity, used, packageCycleId,
         billingUnit: (sameAgreement ? prior.billingUnit : undefined) ?? assignment?.unit,
         agreedPrice: (sameAgreement ? prior.agreedPrice : undefined) ?? assignment?.price };
 });
 for (const entry of entries) {
     const prior = r.attendance?.find(item => item.clientId === entry.clientId);
     if (entry === prior || (!entry.used && !prior?.used)) continue;
     (r.financialAudit ||= []).push({
         timestamp: new Date().toISOString(), action: 'Package attendance updated',
         clientId: entry.clientId, clientName: entry.name, appointmentId: r.id, appointmentDate: r.date,
         before: prior ? { assignmentId: prior.assignmentId, cycleId: prior.packageCycleId, used: prior.used } : null,
         after: { assignmentId: entry.assignmentId, cycleId: entry.packageCycleId, used: entry.used }
     });
 }
 r.participants=r.participants.map(p=>{const a=entries.find(e=>e.clientId===p.clientId);return {...p,assignmentId:a.assignmentId,serviceId:a.serviceId,serviceName:a.serviceName};});r.attendance=entries;calendarWrite(rows);return {appointments:rows};
});

function billingDraft(rows, client, items, metadata, date, taxRate) {
    const id = serviceUuid();
    const invoice = {
        id, number: 'BB-' + id, clientId: client.id, clientName: finance.clientName(client),
        date, due: date, status: 'Draft', payments: [], notes: '', ...metadata,
        items: items.map(item => ({ ...item, billingLineId: serviceUuid() }))
    };
    Object.assign(invoice, invoiceTotals(items, 0, taxRate));
    finance.audit(invoice, 'Billing draft generated', { kind: metadata.billingKind, total: invoice.total });
    rows.push(invoice);
    return invoice;
}

serviceHandler('bb25-list', () => {
    const invoices = invoiceRead();
    const appointments = calendarRead();
    const clients = serviceClients();
    return {
        invoices,
        sessions: finance.unbilled(appointments, clients, invoices),
        clients: clients.map(client => ({
            id: client.id, name: finance.clientName(client),
            monthly: (client.serviceAssignments || []).filter(assignment => assignment.unit === 'Monthly'),
            packages: (client.serviceAssignments || []).filter(assignment => assignment.unit === 'Package').map(assignment => ({
                ...assignment, cycles: finance.packageCycles(invoices, appointments, client, assignment)
            }))
        })),
        attendanceAudit: appointments.flatMap(appointment => appointment.financialAudit || [])
    };
});

serviceHandler('bb25-generate', data => {
    const rows = invoiceRead();
    const clients = serviceClients();
    const date = invoiceDate(data.date);
    const taxRate = Number(data.taxRate);
    const generated = [];
    if (data.kind === 'Session') {
        if (!Array.isArray(data.keys) || !data.keys.length || new Set(data.keys).size !== data.keys.length) {
            throw Error('Select one or more distinct unbilled sessions.');
        }
        const available = new Map(finance.unbilled(calendarRead(), clients, rows).map(session => [session.key, session]));
        const byClient = new Map();
        for (const key of data.keys) {
            const session = available.get(key);
            if (!session) throw Error('A selected session is no longer available for billing.');
            const items = byClient.get(session.clientId) || [];
            items.push(session.item);
            if (items.length > 200) throw Error('Select at most 200 sessions per client at a time.');
            byClient.set(session.clientId, items);
        }
        for (const [clientId, items] of byClient) {
            generated.push(billingDraft(rows, clients.find(client => client.id === clientId), items,
                { billingKind: 'Session' }, date, taxRate));
        }
    } else {
        const client = clients.find(row => row.id === data.clientId);
        if (!client) throw Error('Choose a client.');
        if (data.kind === 'Monthly') {
            const period = String(data.period || '');
            invoiceDate(period + '-01');
            if (finance.live(rows).some(row => row.clientId === client.id && row.billingPeriod === period)) {
                throw Error('A monthly invoice already exists for this client and period.');
            }
            const agreements = finance.coveredMonths(client, period);
            if (!agreements.length) throw Error('No monthly agreements cover this period.');
            const items = agreements.map(agreement => {
                const rate = cents(agreement.price);
                return { description: agreement.name + ' — ' + period, qty: 1, rate, amount: rate,
                    assignmentId: agreement.id, serviceId: agreement.serviceId };
            });
            if (items.length > 200) throw Error('Too many monthly agreements on one invoice.');
            generated.push(billingDraft(rows, client, items, { billingKind: 'Monthly', billingPeriod: period }, date, taxRate));
        } else if (data.kind === 'Package') {
            const assignment = client.serviceAssignments?.find(row =>
                row.id === data.assignmentId && row.unit === 'Package' && row.status === 'Active');
            if (!assignment || !Number.isInteger(assignment.sessions) || assignment.sessions < 1) {
                throw Error('Choose an active package agreement with a valid session count.');
            }
            const startDate = invoiceDate(data.startDate);
            if (startDate < assignment.startDate) throw Error('The package starts before the agreement.');
            if (finance.live(rows).some(row => row.clientId === client.id &&
                row.packagePurchase?.assignmentId === assignment.id && row.packagePurchase.startDate === startDate)) {
                throw Error('This package agreement already has a purchase starting on that date.');
            }
            const rate = cents(assignment.price);
            const item = { description: assignment.name + ' — ' + assignment.sessions + ' sessions from ' + startDate,
                qty: 1, rate, amount: rate, assignmentId: assignment.id, serviceId: assignment.serviceId };
            generated.push(billingDraft(rows, client, [item], { billingKind: 'Package',
                packagePurchase: { assignmentId: assignment.id, startDate, capacity: assignment.sessions }
            }, date, taxRate));
        } else {
            throw Error('Choose a billing action.');
        }
    }
    invoiceWrite(rows);
    return { invoices: generated };
});

function financialReason(value) {
    const reason = String(value || '').trim().slice(0, 500);
    if (!reason) throw Error('Enter a reason for the audit history.');
    return reason;
}

function purchaseHasUsage(invoice) {
    return invoice.packagePurchase && finance.packageUsage(calendarRead(), invoice.clientId,
        invoice.packagePurchase.assignmentId, invoice.id) > 0;
}

serviceHandler('bb25-void', data => {
    const invoices = invoiceRead();
    const invoice = invoices.find(row => row.id === data.id);
    if (!invoice || !['Draft', 'Issued'].includes(invoice.status)) throw Error('Choose an active invoice.');
    const reason = financialReason(data.reason);
    if (finance.netPaid(invoice) !== 0) throw Error('Reverse recorded payments before voiding this invoice.');
    if (purchaseHasUsage(invoice)) throw Error('This package has attendance allocated to it.');
    invoice.voidedFrom = invoice.status;
    invoice.status = 'Voided';
    finance.audit(invoice, 'Invoice voided', { reason });
    invoiceWrite(invoices);
    return { invoice };
});

serviceHandler('bb25-adjust-payment', data => {
    const invoices = invoiceRead();
    const invoice = invoices.find(row => row.id === data.id);
    if (!invoice || invoice.status !== 'Issued') throw Error('Choose an issued invoice.');
    const original = invoice.payments.find(payment => payment.id === data.paymentId && payment.amount > 0);
    if (!original || invoice.payments.some(payment => payment.reverses === original.id)) {
        throw Error('Choose a payment that has not been reversed.');
    }
    const reason = financialReason(data.reason);
    const reversed = { ...paymentEntry(data, -original.amount), reverses: original.id, reason };
    if (reversed.date < original.date) throw Error('The adjustment date precedes the original payment.');
    const amount = data.mode === 'Correction' ? cents(data.amount) : 0;
    if (!['Correction', 'Reversal'].includes(data.mode) || (data.mode === 'Correction' && !amount)) {
        throw Error('Choose a reversal or enter a positive corrected amount.');
    }
    const newPaid = finance.netPaid(invoice) - original.amount + amount;
    if (newPaid < 0 || newPaid > invoice.total) throw Error('The adjustment would produce an invalid balance.');
    if (newPaid !== invoice.total && purchaseHasUsage(invoice)) {
        throw Error('The correction would leave a used prepaid package unpaid.');
    }
    invoice.payments.push(reversed);
    let replacement;
    if (amount) {
        replacement = { ...paymentEntry(data, amount), corrects: original.id };
        invoice.payments.push(replacement);
    }
    finance.audit(invoice, amount ? 'Payment corrected' : 'Payment reversed', {
        reason, paymentId: original.id, reversalId: reversed.id, replacementId: replacement?.id,
        amount: amount - original.amount
    });
    invoiceWrite(invoices);
    return { invoice };
});


function packageInvoiceCandidate(invoice, clientId, assignment) {
    const line = invoice.items[0];
    return assignment.status === 'Active' && assignment.packageLedgerRequired && Number.isInteger(assignment.sessions) && assignment.sessions > 0 &&
        invoice.clientId === clientId && invoice.status === 'Issued' && !invoice.billingKind && !invoice.packagePurchase &&
        invoice.total > 0 && finance.netPaid(invoice) === invoice.total && invoice.items.length === 1 &&
        invoice.discount === 0 && (line.qty === 1 || line.qty === assignment.sessions) &&
        line.amount === Math.round(assignment.price * 100) &&
        (!line.assignmentId || line.assignmentId === assignment.id);
}

serviceHandler('bb25-link-package-payment', data => {
    const client = serviceClients().find(row => row.id === data.clientId);
    const assignment = client?.serviceAssignments?.find(row => row.id === data.assignmentId && row.unit === 'Package');
    const invoices = invoiceRead();
    const invoice = invoices.find(row => row.id === data.invoiceId);
    if (!assignment || !invoice || !packageInvoiceCandidate(invoice, client.id, assignment)) {
        throw Error('Choose an eligible paid invoice for this active package assignment.');
    }
    const startDate = invoiceDate(data.startDate);
    if (startDate < assignment.startDate) throw Error('The package starts before the agreement.');
    if (finance.live(invoices).some(row => row.clientId === client.id &&
        row.packagePurchase?.assignmentId === assignment.id && row.packagePurchase.startDate === startDate)) {
        throw Error('This package agreement already has a purchase starting on that date.');
    }
    invoice.packagePurchase = { assignmentId: assignment.id, startDate, capacity: assignment.sessions };
    finance.audit(invoice, 'Existing paid invoice applied to package', invoice.packagePurchase);
    invoiceWrite(invoices);
    return { invoice };
});

const { buildBusinessReport, businessReportCsv } = require('./business-report');

function loadBusinessReport(data = {}) {
    const today = localInvoiceDate();
    const from = invoiceDate(data.from || today.slice(0, 7) + '-01');
    const to = invoiceDate(data.to || today);
    if (from > to) throw Error('The start date must be on or before the end date.');
    if ((Date.parse(to) - Date.parse(from)) / 86400000 > 366 * 5) throw Error('Choose a range of five years or less.');
    const clients = serviceClients();
    const selected = data.clientId === '' || data.clientId == null ? null :
        clients.find(row => String(row.id) === String(data.clientId));
    if (selected === undefined) throw Error('Choose an existing client.');
    const clientId = selected?.id ?? null;
    return { ...buildBusinessReport({ clients, invoices: invoiceRead(), appointments: calendarRead(),
        from, to, clientId, today }), from, to, clientId };
}

serviceHandler('bb26-business-report', data => ({ report: loadBusinessReport(data) }));
ipcMain.handle('bb26-export-business-report', async (_event, data) => {
    try {
        const report = loadBusinessReport(data);
        const result = await dialog.showSaveDialog({
            defaultPath: 'BusyBodyz-Business-Report-' + report.from + '-to-' + report.to + '.csv',
            filters: [{ name: 'CSV spreadsheet', extensions: ['csv'] }]
        });
        if (result.canceled || !result.filePath) return { success: true, canceled: true };
        fs.writeFileSync(result.filePath, businessReportCsv(report), 'utf8');
        return { success: true, filePath: result.filePath };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

const { buildReminders } = require('./communications');

function communicationFile() {
    return path.join(app.getPath('userData'), 'busybodyz-communications.json');
}

function communicationHistory() {
    const file = communicationFile();
    if (!fs.existsSync(file)) return [];
    const history = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(history)) throw Error('Invalid communication history. The file was preserved.');
    return history;
}

function communicationQueue(history, days) {
    if (![1, 7, 14, 30].includes(days)) throw Error('Choose a valid reminder window.');
    const now = new Date();
    const today = localInvoiceDate();
    const nowTime = [now.getHours(), now.getMinutes()].map(number => String(number).padStart(2, '0')).join(':');
    const through = new Date(today + 'T00:00:00Z');
    through.setUTCDate(through.getUTCDate() + days - 1);
    return buildReminders({ history, clients: serviceClients(), invoices: invoiceRead(), appointments: calendarRead(),
        today, nowTime, through: through.toISOString().slice(0, 10) });
}

serviceHandler('bb27-communications', (data = {}) => {
    const history = communicationHistory();
    return { reminders: communicationQueue(history, data.days ?? 7), history: [...history].reverse() };
});

serviceHandler('bb27-log-reminder', data => {
    const history = communicationHistory();
    const reminder = communicationQueue(history, data.days).find(row => row.key === data.key);
    if (!reminder || reminder.revision !== data.revision) {
        throw Error('This reminder changed. Refresh the queue and review the updated draft.');
    }
    if (reminder.sentAt) throw Error('This version has already been recorded as sent.');
    const channel = data.channel;
    if (!['Email', 'Text', 'Phone', 'Other'].includes(channel)) throw Error('Choose a contact method.');
    const subject = String(data.subject || '').trim();
    const message = String(data.message || '').trim();
    if (!subject || subject.length > 200 || !message || message.length > 4000) throw Error('Enter a subject and message within the length limits.');
    history.push({ key: reminder.key, revision: reminder.revision, type: reminder.type, label: reminder.label,
        clientName: reminder.clientName, channel, subject, message, sentAt: new Date().toISOString() });
    const file = communicationFile();
    fs.writeFileSync(file + '.tmp', JSON.stringify(history, null, 2), 'utf8');
    fs.renameSync(file + '.tmp', file);
    return {};
});

serviceHandler('bb27-copy-reminder', data => {
    if (typeof data?.text !== 'string' || !data.text.trim() || data.text.length > 5000) {
        throw Error('Enter a message before copying.');
    }
    clipboard.writeText(data.text);
    return {};
});

const backups = require('./profile-backup');
let backupError = '';
let recoveryResult = null;

function profileDirectory() {
    return app.getPath('userData');
}

function startWithRecovery() {
    try {
        recoveryResult = backups.applyPendingRestore(profileDirectory(), { isTest: Boolean(process.env.BUSYBODYZ_TEST_PROFILE) });
    } catch (error) {
        dialog.showErrorBox('BusyBodyzOffice recovery paused',
            error.message + '\nThe app will retry the queued restore at the next launch. Profile: ' + profileDirectory());
        app.quit();
        return;
    }
    createWindow();
    runAutomaticBackup();
    setInterval(runAutomaticBackup, 60 * 60 * 1000).unref();
}

function runAutomaticBackup() {
    const profile = profileDirectory();
    try {
        if (backups.pendingRestore(profile)) return;
        const { directory, frequency, lastAutomaticAt } = backups.backupPreferences(profile);
        if (!backups.autoBackupDue(frequency, lastAutomaticAt)) return;
        const lastBackup = backups.createBackup(profile, directory, 'automatic');
        backups.backupPreferences(profile, { lastAutomaticAt: lastBackup.createdAt, lastBackup });
        backupError = '';
    } catch (error) {
        backupError = error.message;
    }
}

function backupStatus() {
    const profile = profileDirectory();
    return { ...backups.backupPreferences(profile),
        isTest: Boolean(process.env.BUSYBODYZ_TEST_PROFILE),
        restoreQueued: Boolean(backups.pendingRestore(profile)), recoveryResult, backupError,
        business: { invoiceFolder: readSettings().invoiceFolder || '' } };
}

serviceHandler('bb28-settings', backupStatus);
serviceHandler('bb28-backup-frequency', frequency => {
    if (!['Off', 'Daily', 'Weekly'].includes(frequency)) throw Error('Choose a valid backup frequency.');
    backups.backupPreferences(profileDirectory(), { frequency });
    backupError = '';
    runAutomaticBackup();
    return backupStatus();
});
serviceHandler('bb28-backup-now', () => {
    const profile = profileDirectory();
    const lastBackup = backups.createBackup(profile, backups.backupPreferences(profile).directory);
    backups.backupPreferences(profile, { lastBackup });
    backupError = '';
    return backupStatus();
});

function backupDialog(channel, handler) {
    ipcMain.handle(channel, async () => {
        try { return { success: true, ...await handler() }; }
        catch (error) { return { success: false, error: error.message }; }
    });
}

backupDialog('bb28-choose-backup-folder', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({ title: 'Choose backup folder',
        properties: ['openDirectory', 'createDirectory'] });
    if (canceled || !filePaths[0]) return { canceled: true };
    backups.backupPreferences(profileDirectory(), { directory: filePaths[0] });
    backupError = '';
    runAutomaticBackup();
    return backupStatus();
});

backupDialog('bb28-open-backup-folder', async () => {
    const { directory } = backups.backupPreferences(profileDirectory());
    fs.mkdirSync(directory, { recursive: true });
    const error = await shell.openPath(directory);
    if (error) throw Error(error);
    return {};
});

backupDialog('bb28-restore-backup', async () => {
    const profile = profileDirectory();
    if (backups.pendingRestore(profile)) throw Error('A restore is already queued for the next launch.');
    const result = await dialog.showOpenDialog({ title: 'Choose a BusyBodyzOffice backup file',
        defaultPath: backups.backupPreferences(profile).directory,
        filters: [{ name: 'BusyBodyzOffice backup', extensions: ['bbbackup'] }], properties: ['openFile'] });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const file = result.filePaths[0];
    const snapshot = backups.readBackup(file);
    const confirmation = await dialog.showMessageBox({
        type: 'warning', buttons: ['Cancel', 'Queue restore'], defaultId: 0, cancelId: 0,
        title: 'Restore BusyBodyzOffice backup',
        message: 'Replace app records in this profile at the next launch?',
        detail: 'Backup: ' + path.basename(file) + '\nCreated: ' + new Date(snapshot.createdAt).toLocaleString() +
            '\nProfile: ' + profile + '\n\nA pre-restore backup will be saved in the profile’s Backups folder.'
    });
    if (confirmation.response !== 1) return { canceled: true };
    backups.queueRestore(profile, snapshot);
    return backupStatus();
});

ipcMain.handle('bb29-profile-mode', () => process.env.BUSYBODYZ_TEST_PROFILE ? 'Test' : 'Live');


backupDialog('bb30-reset-test-profile', async () => {
    if (!process.env.BUSYBODYZ_TEST_PROFILE) throw Error('Reset is available only in a test profile.');
    const profile = profileDirectory();
    if (backups.pendingRestore(profile)) throw Error('A restore or reset is already queued for the next launch.');
    const confirmation = await dialog.showMessageBox({
        type: 'warning', buttons: ['Cancel', 'Queue test reset'], defaultId: 0, cancelId: 0,
        title: 'Reset BusyBodyzOffice test records',
        message: 'Clear the records in this test profile at the next launch?',
        detail: 'Test profile: ' + profile + '\n\nThe app will save a pre-reset backup before clearing the test records.'
    });
    if (confirmation.response !== 1) return { canceled: true };
    backups.queueTestReset(profile);
    return backupStatus();
});
