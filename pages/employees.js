import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "react-toastify";
import Layout from "../components/layout/Layout";
import DataTable from "../components/common/DataTable";
import { FormDialog, ConfirmDialog } from "../components/forms/enhanced-dialog";
import { FormField, FormSection } from "../components/forms/form-field";
import { OtherDocumentUpload } from "../components/forms/other-document-upload";
import { AvatarUpload } from "../components/forms/avatar-upload";
import { DocumentUpload } from "../components/forms/document-upload";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { Badge } from "../components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "../components/ui/tooltip";
import {
    User,
    Mail,
    Phone,
    Calendar,
    Building2,
    MapPin,
    GraduationCap,
    Briefcase,
    CreditCard,
    Users,
    Trash2,
    RefreshCw,
    Badge as BadgeIcon,
    UserCheck,
    Upload,
    AlertCircle,
} from "lucide-react";
import { formatDate } from "../lib/utils";

const employeeSchema = z.object({
    name: z.string().min(1, "Name is required"),
    mobile: z.string().optional(),
    email: z.string().email("Invalid email").optional().or(z.literal("")),
    doj: z.string().optional(),
    skills: z.string().optional(),
    aadhar: z.string().optional(),
    pan: z.string().optional(),
    dob: z.string().optional(),
    qualification: z.string().optional(),
    post: z.string().optional(),
    address: z.string().optional(),
    contact: z.string().optional(),
    guardianName: z.string().optional(),
    postalCode: z.string().optional(),
    references: z.string().optional(),
    departmentId: z.string().min(1, "Department is required"),
    avatarUrl: z.string().optional(),
    aadharFileUrl: z.string().optional(),
    panFileUrl: z.string().optional(),
    otherFiles: z
        .array(
            z.object({
                url: z.string(),
                description: z.string(),
            })
        )
        .optional(),
});

const fetchEmployees = async () => {
    const response = await fetch("/api/employees");
    if (!response.ok) throw new Error("Failed to fetch employees");
    return response.json();
};

const fetchDepartments = async () => {
    const response = await fetch("/api/departments");
    if (!response.ok) throw new Error("Failed to fetch departments");
    return response.json();
};

const createEmployee = async (data) => {
    console.log("worked");
    const response = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create employee");
    }
    return response.json();
};

const updateEmployee = async ({ id, data }) => {
    const response = await fetch(`/api/employees/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update employee");
    }
    return response.json();
};

const deleteEmployee = async (id) => {
    const response = await fetch(`/api/employees/${id}`, {
        method: "DELETE",
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete employee");
    }
    return response.json();
};

const uploadFile = async (file) => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
    });

    if (!response.ok) {
        throw new Error("File upload failed");
    }

    const data = await response.json();
    return data.urls[0];
};

export default function Employees() {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [employeeToDelete, setEmployeeToDelete] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [otherFiles, setOtherFiles] = useState([]);

    const queryClient = useQueryClient();

    const {
        data: employees,
        isLoading,
        refetch,
    } = useQuery({
        queryKey: ["employees"],
        queryFn: fetchEmployees,
    });

    const { data: departments } = useQuery({
        queryKey: ["departments"],
        queryFn: fetchDepartments,
    });

    const createMutation = useMutation({
        mutationFn: createEmployee,
        onSuccess: () => {
            queryClient.invalidateQueries(["employees"]);
            setIsDialogOpen(false);
            reset();
            toast.success("👤 Employee created successfully!", {
                position: "top-right",
                autoClose: 3000,
            });
        },
        onError: (error) => {
            toast.error(`❌ ${error.message}`, {
                position: "top-right",
                autoClose: 5000,
            });
        },
    });

    const updateMutation = useMutation({
        mutationFn: updateEmployee,
        onSuccess: () => {
            queryClient.invalidateQueries(["employees"]);
            setIsDialogOpen(false);
            setEditingEmployee(null);
            reset();
            toast.success("✅ Employee updated successfully!", {
                position: "top-right",
                autoClose: 3000,
            });
        },
        onError: (error) => {
            toast.error(`❌ ${error.message}`, {
                position: "top-right",
                autoClose: 5000,
            });
        },
    });

    const deleteMutation = useMutation({
        mutationFn: deleteEmployee,
        onSuccess: () => {
            queryClient.invalidateQueries(["employees"]);
            setDeleteDialogOpen(false);
            setEmployeeToDelete(null);
            toast.success("🗑️ Employee deleted successfully!", {
                position: "top-right",
                autoClose: 3000,
            });
        },
        onError: (error) => {
            toast.error(`❌ ${error.message}`, {
                position: "top-right",
                autoClose: 5000,
            });
        },
    });

    const formMethods = useForm({
        resolver: zodResolver(employeeSchema),
    });

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        watch,
        control,
        formState: { errors },
    } = formMethods;

    const watchedDepartmentId = watch("departmentId");
    const watchedName = watch("name");
    const watchedEmail = watch("email");

    const handleFileUpload = async (file, type) => {
        try {
            setUploading(true);
            const url = await uploadFile(file);
            setValue(type, url);
            toast.success("File uploaded successfully!");
        } catch (error) {
            toast.error("Failed to upload file");
            console.error("Upload error:", error);
        } finally {
            setUploading(false);
        }
    };

    const onSubmit = async (data) => {
        const cleanData = {
            ...Object.fromEntries(
                Object.entries(data).map(([key, value]) => [
                    key,
                    value === "" ? null : value,
                ])
            ),
            otherFiles: otherFiles,
        };

        if (editingEmployee) {
            updateMutation.mutate({ id: editingEmployee.id, data: cleanData });
        } else {
            createMutation.mutate(cleanData);
        }
    };

    const handleEdit = (employee) => {
        setEditingEmployee(employee);
        const formData = {
            name: employee.name || "",
            mobile: employee.mobile || "",
            email: employee.email || "",
            doj: employee.doj
                ? new Date(employee.doj).toISOString().split("T")[0]
                : "",
            skills: employee.skills || "",
            aadhar: employee.aadhar || "",
            pan: employee.pan || "",
            dob: employee.dob
                ? new Date(employee.dob).toISOString().split("T")[0]
                : "",
            qualification: employee.qualification || "",
            post: employee.post || "",
            address: employee.address || "",
            contact: employee.contact || "",
            guardianName: employee.guardianName || "",
            postalCode: employee.postalCode || "",
            references: employee.references || "",
            departmentId: employee.departmentId || "",
        };
        reset(formData);
        setValue("avatarUrl", employee.avatarUrl || "");
        setValue("aadharFileUrl", employee.aadharFileUrl || "");
        setValue("panFileUrl", employee.panFileUrl || "");

        // Handle both old and new formats of otherFiles
        const otherFilesData = employee.otherFiles || [];
        const formattedOtherFiles = otherFilesData.map((file, index) => {
            if (typeof file === "string") {
                // Old format - just URL string
                return {
                    id: `legacy-${index}`,
                    url: file,
                    fileName: file.split("/").pop() || `Document ${index + 1}`,
                    fileType: file.split(".").pop()?.toLowerCase() || "unknown",
                    fileExtension:
                        file.split(".").pop()?.toLowerCase() || "unknown",
                    description: `Document ${index + 1}`,
                    uploadedAt: new Date().toISOString(),
                };
            } else if (file.url && !file.id) {
                // Partial new format - has url and description but no id
                return {
                    id: `migrated-${index}`,
                    url: file.url,
                    fileName:
                        file.url.split("/").pop() ||
                        file.fileName ||
                        `Document ${index + 1}`,
                    fileType:
                        file.fileType ||
                        file.url.split(".").pop()?.toLowerCase() ||
                        "unknown",
                    fileExtension:
                        file.fileExtension ||
                        file.url.split(".").pop()?.toLowerCase() ||
                        "unknown",
                    description: file.description || `Document ${index + 1}`,
                    uploadedAt: file.uploadedAt || new Date().toISOString(),
                };
            } else {
                // New format - complete object
                return file;
            }
        });

        setOtherFiles(formattedOtherFiles);
        setIsDialogOpen(true);
    };

    const handleDelete = (employee) => {
        setEmployeeToDelete(employee);
        setDeleteDialogOpen(true);
    };

    const handleAdd = () => {
        setEditingEmployee(null);
        reset({
            name: "",
            mobile: "",
            email: "",
            doj: "",
            skills: "",
            aadhar: "",
            pan: "",
            dob: "",
            qualification: "",
            post: "",
            address: "",
            contact: "",
            guardianName: "",
            postalCode: "",
            references: "",
            departmentId: "",
        });
        setValue("avatarUrl", "");
        setValue("aadharFileUrl", "");
        setValue("panFileUrl", "");
        setOtherFiles([]);
        setIsDialogOpen(true);
    };

    const handleRefresh = () => {
        refetch();
        toast.info("🔄 Data refreshed!", {
            position: "top-right",
            autoClose: 2000,
        });
    };

    const confirmDelete = () => {
        if (employeeToDelete) {
            deleteMutation.mutate(employeeToDelete.id);
        }
    };

    const columns = [
        {
            header: "ID",
            key: "employeeId",
            render: (employee) => (
                <span className="font-mono text-sm text-gray-900">
                    {employee.employeeId}
                </span>
            ),
        },
        {
            header: "Employee",
            key: "name",
            render: (employee) => (
                <div className="flex items-center gap-3">
                    <Avatar className="w-12 h-12 border-2 border-gray-200">
                        {employee.avatarUrl ? (
                            <AvatarImage
                                src={employee.avatarUrl}
                                alt={employee.name}
                                className="object-cover"
                            />
                        ) : (
                            <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white font-semibold">
                                {employee.name
                                    ?.split(" ")
                                    .map((n) => n[0])
                                    .join("")
                                    .toUpperCase() || "U"}
                            </AvatarFallback>
                        )}
                    </Avatar>
                    <div>
                        <div className="font-semibold text-gray-900">
                            {employee.name}
                        </div>
                        <div className="text-sm text-gray-500 flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {employee.email || "No email"}
                        </div>
                    </div>
                </div>
            ),
        },
        {
            header: "Department",
            key: "department",
            render: (employee) => (
                <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-gray-500" />
                    <span className="font-medium text-gray-900">
                        {employee.department?.name || "No Department"}
                    </span>
                </div>
            ),
        },
        {
            header: "Contact",
            key: "mobile",
            render: (employee) => (
                <div className="space-y-1">
                    {employee.mobile && (
                        <div className="flex items-center gap-2 text-sm">
                            <Phone className="h-3 w-3 text-gray-500" />
                            <span>{employee.mobile}</span>
                        </div>
                    )}
                    {employee.email && (
                        <div className="flex items-center gap-2 text-sm">
                            <Mail className="h-3 w-3 text-gray-500" />
                            <span className="text-blue-600">
                                {employee.email}
                            </span>
                        </div>
                    )}
                </div>
            ),
        },
        {
            header: "Position",
            key: "post",
            render: (employee) => (
                <div className="space-y-1">
                    {employee.post && (
                        <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-gray-500" />
                            <span className="font-medium text-gray-900">
                                {employee.post}
                            </span>
                        </div>
                    )}
                    {employee.qualification && (
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <GraduationCap className="h-3 w-3" />
                            <span>{employee.qualification}</span>
                        </div>
                    )}
                </div>
            ),
        },
        {
            header: "Join Date",
            key: "doj",
            render: (employee) => (
                <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-gray-500" />
                    <div>
                        <div className="text-sm font-medium text-gray-900">
                            {employee.doj
                                ? formatDate(employee.doj)
                                : "Not specified"}
                        </div>
                        {employee.doj && (
                            <div className="text-xs text-gray-500">
                                {Math.floor(
                                    (new Date() - new Date(employee.doj)) /
                                        (1000 * 60 * 60 * 24)
                                )}{" "}
                                days ago
                            </div>
                        )}
                    </div>
                </div>
            ),
        },
        {
            header: "Status",
            key: "status",
            render: (employee) => (
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="text-sm font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full">
                        Active
                    </span>
                </div>
            ),
        },
    ];

    const departmentOptions =
        departments?.map((dept) => ({
            value: dept.id,
            label: dept.name,
        })) || [];

    if (isLoading) {
        return (
            <Layout>
                <div className="container mx-auto py-8 space-y-8">
                    <div className="space-y-2">
                        <div className="h-8 w-48 bg-muted animate-pulse rounded-md" />
                        <div className="h-4 w-96 bg-muted animate-pulse rounded-md" />
                    </div>
                    <div className="space-y-4">
                        <div className="h-10 w-full bg-muted animate-pulse rounded-md" />
                        {[1, 2, 3].map((i) => (
                            <div
                                key={i}
                                className="h-16 w-full bg-muted animate-pulse rounded-md"
                            />
                        ))}
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="container mx-auto py-2 space-y-2">
                <DataTable
                    title="Employees"
                    description="Comprehensive employee directory and management"
                    data={employees || []}
                    columns={columns}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onAdd={handleAdd}
                    onRefresh={handleRefresh}
                    loading={isLoading}
                    searchable={true}
                    sortable={true}
                    paginated={true}
                    pageSize={10}
                    emptyMessage="No employees found. Add your first employee to get started!"
                />

                <FormDialog
                    open={isDialogOpen}
                    onOpenChange={setIsDialogOpen}
                    title={
                        editingEmployee ? "Edit Employee" : "Add New Employee"
                    }
                    description={
                        editingEmployee
                            ? "Update employee information in your organization."
                            : "Add a new employee to your organization."
                    }
                    onSubmit={handleSubmit(onSubmit)}
                    isLoading={
                        createMutation.isLoading || updateMutation.isLoading
                    }
                    isEdit={!!editingEmployee}
                    size="lg"
                    formMethods={formMethods}
                >
                    <FormSection
                        title="Personal Information"
                        description="Basic personal details"
                    >
                        <div className="space-y-4">
                            <AvatarUpload
                                value={watch("avatarUrl")}
                                onChange={(url) => setValue("avatarUrl", url)}
                                label="Profile Picture"
                                description="Upload employee's profile picture"
                                loading={uploading}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    label="Full Name"
                                    name="name"
                                    description="Employee's full name"
                                    register={register}
                                    control={control}
                                    error={errors.name}
                                />

                                <FormField
                                    label="Email Address"
                                    name="email"
                                    description="Work email address"
                                    register={register}
                                    control={control}
                                    error={errors.email}
                                />

                                <FormField
                                    label="Mobile Number"
                                    name="mobile"
                                    description="Contact number"
                                    register={register}
                                    control={control}
                                    error={errors.mobile}
                                />

                                <FormField
                                    label="Date of Birth"
                                    name="dob"
                                    description="Date of birth"
                                    type="date"
                                    register={register}
                                    control={control}
                                    error={errors.dob}
                                />

                                <FormField
                                    label="Alternative Contact"
                                    name="contact"
                                    description="Alternative contact number"
                                    register={register}
                                    control={control}
                                    error={errors.contact}
                                />

                                <FormField
                                    label="Guardian Name"
                                    name="guardianName"
                                    description="Name of guardian"
                                    register={register}
                                    control={control}
                                    error={errors.guardianName}
                                />
                            </div>
                        </div>
                    </FormSection>

                    <FormSection
                        title="Contact Information"
                        description="Address and postal details"
                    >
                        <div className="grid gap-4">
                            <FormField
                                label="Address"
                                name="address"
                                description="Complete residential address"
                                type="textarea"
                                register={register}
                                control={control}
                                error={errors.address}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    label="Postal Code"
                                    name="postalCode"
                                    description="ZIP or postal code"
                                    register={register}
                                    control={control}
                                    error={errors.postalCode}
                                />

                                <FormField
                                    label="References"
                                    name="references"
                                    description="Reference contacts"
                                    register={register}
                                    control={control}
                                    error={errors.references}
                                />
                            </div>
                        </div>
                    </FormSection>

                    <FormSection
                        title="Employment Details"
                        description="Job and professional information"
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                label="Department"
                                name="departmentId"
                                description="Select department"
                                type="select"
                                register={register}
                                control={control}
                                error={errors.departmentId}
                                options={departmentOptions}
                            />

                            <FormField
                                label="Position"
                                name="post"
                                description="Current job position"
                                register={register}
                                control={control}
                                error={errors.post}
                            />

                            <FormField
                                label="Date of Joining"
                                name="doj"
                                description="When the employee started"
                                type="date"
                                register={register}
                                control={control}
                                error={errors.doj}
                            />

                            <FormField
                                label="Qualification"
                                name="qualification"
                                description="Highest educational qualification"
                                register={register}
                                control={control}
                                error={errors.qualification}
                            />

                            <div className="md:col-span-2">
                                <FormField
                                    label="Skills"
                                    name="skills"
                                    description="Skills and expertise"
                                    type="textarea"
                                    register={register}
                                    control={control}
                                    error={errors.skills}
                                />
                            </div>
                        </div>
                    </FormSection>

                    <FormSection
                        title="Documents"
                        description="ID proofs and documents"
                    >
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField
                                    label="Aadhaar Number"
                                    name="aadhar"
                                    description="Enter Aadhaar card number"
                                    register={register}
                                    control={control}
                                    error={errors.aadhar}
                                />

                                <FormField
                                    label="PAN Number"
                                    name="pan"
                                    description="Enter PAN card number"
                                    register={register}
                                    control={control}
                                    error={errors.pan}
                                />
                            </div>

                            <div className="space-y-4">
                                <DocumentUpload
                                    value={watch("aadharFileUrl")}
                                    onChange={(url) =>
                                        setValue("aadharFileUrl", url)
                                    }
                                    label="Aadhaar Card Document"
                                    description="Upload Aadhaar card (PDF, JPG, PNG)"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    maxSize={5}
                                    loading={uploading}
                                />

                                <DocumentUpload
                                    value={watch("panFileUrl")}
                                    onChange={(url) =>
                                        setValue("panFileUrl", url)
                                    }
                                    label="PAN Card Document"
                                    description="Upload PAN card (PDF, JPG, PNG)"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    maxSize={5}
                                    loading={uploading}
                                />

                                <OtherDocumentUpload
                                    value={otherFiles}
                                    onChange={setOtherFiles}
                                    label="Other Documents"
                                    description="Upload additional documents (ID proofs, certificates, etc.)"
                                    maxSize={5}
                                />

                                {/* Legacy file display - keeping for backward compatibility */}
                                {otherFiles
                                    .filter(
                                        (file) =>
                                            typeof file === "string" || !file.id
                                    )
                                    .map((file, index) => (
                                        <div
                                            key={index}
                                            className="flex items-center gap-2 p-2 rounded-md border bg-white"
                                        >
                                            <input
                                                type="text"
                                                placeholder="Document description"
                                                className="flex-1 bg-transparent border-none focus:outline-none text-sm"
                                                value={file.description || ""}
                                                onChange={(e) => {
                                                    const newFiles = [
                                                        ...otherFiles,
                                                    ];
                                                    if (
                                                        typeof newFiles[
                                                            index
                                                        ] === "string"
                                                    ) {
                                                        newFiles[index] = {
                                                            url: newFiles[
                                                                index
                                                            ],
                                                            description:
                                                                e.target.value,
                                                        };
                                                    } else {
                                                        newFiles[
                                                            index
                                                        ].description =
                                                            e.target.value;
                                                    }
                                                    setOtherFiles(newFiles);
                                                }}
                                            />
                                            <button
                                                type="button"
                                                className="text-destructive hover:text-destructive/80"
                                                onClick={() => {
                                                    setOtherFiles((files) =>
                                                        files.filter(
                                                            (_, i) =>
                                                                i !== index
                                                        )
                                                    );
                                                }}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </FormSection>
                </FormDialog>

                <ConfirmDialog
                    open={deleteDialogOpen}
                    onOpenChange={setDeleteDialogOpen}
                    title="Delete Employee"
                    description={
                        employeeToDelete
                            ? `Are you sure you want to delete "${employeeToDelete.name}"? This action cannot be undone.`
                            : "Are you sure you want to delete this employee?"
                    }
                    onConfirm={confirmDelete}
                    loading={deleteMutation.isLoading}
                    actionLabel="Delete Employee"
                    actionVariant="destructive"
                />
            </div>
        </Layout>
    );
}
