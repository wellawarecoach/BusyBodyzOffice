const {
    app,
    BrowserWindow,
    ipcMain,
    dialog,
    shell
} = require("electron");
const path = require("path");
const fs = require("fs");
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
    const rows=JSON.parse(fs.readFileSync(file,"utf8"));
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
serviceHandler('bb21-save',d=>{const rows=invoiceRead(),old=rows.find(r=>r.id===d.id);if(d.id&&!old)throw Error('Invoice not found');if(old&&old.status!=='Draft')throw Error('Only drafts can be edited');const client=serviceClients().find(c=>c.id===d.clientId);if(!client)throw Error('Choose a client');const number=String(d.number||'').trim();if(!/^[A-Za-z0-9-]{1,40}$/.test(number)||rows.some(r=>r.id!==d.id&&r.number.toLowerCase()===number.toLowerCase()))throw Error('Enter a unique invoice number');const date=invoiceDate(d.date),due=invoiceDate(d.due);if(due<date)throw Error('Due date precedes invoice date');if(!Array.isArray(d.items)||!d.items.length||d.items.length>200)throw Error('Add invoice items');const items=d.items.map(i=>{const description=String(i.description||'').trim().slice(0,500),qty=Number(i.qty),rate=cents(i.rate);if(!description||!Number.isFinite(qty)||qty<=0||qty>10000)throw Error('Invalid invoice item');const assignmentId=i.assignmentId||null;const assignment=assignmentId&&(client.serviceAssignments||[]).find(a=>a.id===assignmentId);if(assignmentId&&!assignment)throw Error('Assignment not found');return {description,qty,rate,amount:Math.round(qty*rate),assignmentId,serviceId:assignment?.serviceId||null};});const subtotal=items.reduce((s,i)=>s+i.amount,0),discount=cents(d.discount),taxRate=Number(d.taxRate);if(discount>subtotal||!Number.isFinite(taxRate)||taxRate<0||taxRate>100)throw Error('Invalid discount or tax');const tax=Math.round((subtotal-discount)*taxRate/100),total=subtotal-discount+tax;const row={id:old?.id||serviceUuid(),number,clientId:client.id,clientName:[client.firstName,client.lastName].filter(Boolean).join(' '),date,due,items,subtotal,discount,taxRate,tax,total,status:d.issue?'Issued':'Draft',payments:[],notes:String(d.notes||'').slice(0,2000)};invoiceWrite(old?rows.map(r=>r.id===old.id?row:r):[...rows,row]);return {invoice:row};});
serviceHandler('bb21-payment',d=>{const rows=invoiceRead(),r=rows.find(r=>r.id===d.id);if(!r||r.status!=='Issued')throw Error('Issue invoice first');const amount=cents(d.amount),balance=r.total-r.payments.reduce((s,p)=>s+p.amount,0);if(amount<=0||amount>balance)throw Error('Payment must be positive and not exceed balance');r.payments.push({id:serviceUuid(),date:invoiceDate(d.date),amount,method:String(d.method||'').slice(0,100),reference:String(d.reference||'').slice(0,200)});invoiceWrite(rows);return {invoice:r};});
const invoiceEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const invoiceMoney=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
ipcMain.handle('bb21-pdf',async(_e,id)=>{let win;try{const r=invoiceRead().find(x=>x.id===id);if(!r)throw Error('Invoice not found');const e=invoiceEsc,m=invoiceMoney,paid=r.payments.reduce((s,p)=>s+p.amount,0);const html=`<!doctype html><meta charset="utf-8"><style>body{font:14px Arial;padding:36px}table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #ccc;text-align:left}h1{margin-bottom:0}</style><h1>BusyBodyz</h1><p>Energy & Performance Solutions</p><h2>${e(r.status==='Draft'?'DRAFT ': '')}Invoice ${e(r.number)}</h2><p>Bill to: ${e(r.clientName)}<br>Date: ${e(r.date)} · Due: ${e(r.due)}</p><table><tr><th>Description</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr>${r.items.map(i=>`<tr><td>${e(i.description)}</td><td>${i.qty}</td><td>${m(i.rate)}</td><td>${m(i.amount)}</td></tr>`).join('')}</table><p>Subtotal: ${m(r.subtotal)}<br>Discount: ${m(r.discount)}<br>Tax (${r.taxRate}%): ${m(r.tax)}<br>Total: ${m(r.total)}<br>Paid: ${m(paid)}<br>Balance: ${m(r.total-paid)}</p><p>${e(r.notes)}</p>`;const result=await dialog.showSaveDialog({defaultPath:path.join(readSettings().invoiceFolder||app.getPath('documents'),`Invoice-${r.number}.pdf`),filters:[{name:'PDF',extensions:['pdf']}]});if(result.canceled)return {success:true,canceled:true};win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));fs.writeFileSync(result.filePath,await win.webContents.printToPDF({pageSize:'Letter',printBackground:true}));return {success:true,filePath:result.filePath};}catch(e){return {success:false,error:e.message};}finally{if(win&&!win.isDestroyed())win.destroy();}});

app.whenReady().then(createWindow);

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
        return r.items;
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
 if(old?.attendance?.length && (date!==old.date || status!==old.status || JSON.stringify(participants.map(p=>[p.clientId,p.assignmentId]))!==JSON.stringify(old.participants.map(p=>[p.clientId,p.assignmentId]))))throw Error('Attendance recorded: date, status and participants are protected.');
 const count=old?1:Number(d.count||1),interval=Number(d.interval||7);if(!Number.isInteger(count)||count<1||count>52||![1,7,14,28].includes(interval))throw Error('Invalid recurrence.');
 const seriesId=old?.seriesId||(count>1?serviceUuid():'');const additions=[];
 for(let i=0;i<count;i++){const day=new Date(date+'T00:00:00Z');day.setUTCDate(day.getUTCDate()+i*interval);const dayString=day.toISOString().slice(0,10);const row={id:old?.id||serviceUuid(),seriesId,attendance:old?.attendance||[],title,date:dayString,start,duration,type,status,participants,location:String(d.location||'').slice(0,300),notes:String(d.notes||'').slice(0,2000)};
 const conflict=[...rows,...additions].find(x=>x.id!==row.id&&x.date===row.date&&!['Cancelled','Rescheduled'].includes(x.status)&&!['Cancelled','Rescheduled'].includes(row.status)&&calendarMinutes(x.start)<calendarMinutes(start)+duration&&calendarMinutes(start)<calendarMinutes(x.start)+x.duration);if(conflict)throw Error('Scheduling conflict on '+dayString+' with '+conflict.title+' at '+conflict.start+'. No changes saved.');additions.push(row);}
 const next=[...rows.filter(x=>x.id!==d.id),...additions];calendarWrite(next);return {appointments:next};
});
serviceHandler('bb23-delete',id=>{const rows=calendarRead(),r=rows.find(x=>x.id===id);if(!r)throw Error('Appointment not found.');if(r.attendance?.length)throw Error('Appointment has attendance history.');if(r.status==='Completed')throw Error('Completed appointments are retained for history.');const next=rows.filter(x=>x.id!==id);calendarWrite(next);return {appointments:next};});

// Batch 24: attendance lives with the appointment; balances are derived, never decremented twice.
const attendanceOptions=['Attended','Absent','No-show','Late cancellation','Cancelled','Rescheduled'];
function sessionHistory(rows,clientId){return rows.flatMap(r=>(r.attendance||[]).filter(p=>p.clientId===clientId).map(p=>({...p,appointmentId:r.id,date:r.date,title:r.title}))).sort((a,b)=>b.date.localeCompare(a.date));}
serviceHandler('bb24-history',id=>({history:sessionHistory(calendarRead(),id)}));
serviceHandler('bb24-attendance',d=>{
 const rows=calendarRead(),r=rows.find(x=>x.id===d.id);if(!r)throw Error('Appointment not found.');
 if(!['Completed','Cancelled','No-show','Rescheduled'].includes(r.status))throw Error('Set appointment outcome before recording attendance.');
 if(!Array.isArray(d.entries)||d.entries.length!==r.participants.length||new Set(d.entries.map(x=>x.clientId)).size!==r.participants.length)throw Error('Record each participant once.');
 const clients=serviceClients();
 const entries=r.participants.map(p=>{const e=d.entries.find(x=>x.clientId===p.clientId);if(!e||!attendanceOptions.includes(e.outcome)||typeof e.chargeable!=='boolean')throw Error('Choose attendance for each participant.');if(e.chargeable&&['Cancelled','Rescheduled','Absent'].includes(e.outcome))throw Error('This outcome cannot be chargeable.');if(r.status!=='Completed'&&e.outcome==='Attended')throw Error('Attended requires a completed appointment.');const prior=r.attendance?.find(x=>x.clientId===p.clientId);const aid=e.assignmentId??p.assignmentId;const a=(clients.find(c=>c.id===p.clientId)?.serviceAssignments||[]).find(a=>a.id===aid);if(aid&&!a)throw Error('Assigned service missing.');if(e.chargeable&&!aid)throw Error('Choose an assigned service for '+p.name+' before recording chargeable attendance.');if(aid!==p.assignmentId&&a?.status!=='Active')throw Error('Choose an active assignment for correction.');if(aid!==p.assignmentId&&a?.startDate>r.date)throw Error('Assignment starts after appointment date.');const capacity=a?.unit==='Package'?a.sessions:null;if(a?.unit==='Package'&&(!Number.isInteger(capacity)||capacity<1))throw Error('Invalid package capacity.');const used=Number.isInteger(capacity)&&capacity>0&&e.chargeable?1:0;const others=sessionHistory(rows,p.clientId).filter(x=>x.appointmentId!==r.id&&x.assignmentId===aid).reduce((s,x)=>s+x.used,0);if(used&&others+used>capacity)throw Error('Package exhausted for '+p.name+'.');return {...p,assignmentId:aid,serviceId:a?.serviceId||'',serviceName:a?.name||'',outcome:e.outcome,chargeable:e.chargeable,capacity,used};});
 r.participants=r.participants.map(p=>{const a=entries.find(e=>e.clientId===p.clientId);return {...p,assignmentId:a.assignmentId,serviceId:a.serviceId,serviceName:a.serviceName};});r.attendance=entries;calendarWrite(rows);return {appointments:rows};
});
