import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "react-toastify";
import ProtectedPage from "../components/ProtectedPage";
import DataTable from "../components/DataTable";
import { FormDialog, ConfirmDialog } from "../components/ui/enhanced-dialog";
import { FormField, FormSection } from "../components/ui/form-field";
import { FileUpload } from "../components/ui/file-upload";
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
    Badge,
    UserCheck,
    Upload,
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

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        watch,
        control,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(employeeSchema),
    });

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

    const handleOtherFileUpload = async (file) => {
        try {
            setUploading(true);
            const url = await uploadFile(file);
            setOtherFiles((prev) => [...prev, { url, description: "" }]);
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
        setOtherFiles(employee.otherFiles || []);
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
                    <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center">
                        <User className="h-6 w-6 text-white" />
                    </div>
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

    return (
        <ProtectedPage>
            <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
                <div className="container mx-auto px-4 py-8">
                    <div className="mb-8">
                        <h1 className="text-4xl font-bold text-gray-800 mb-2">
                            Employee Management
                        </h1>
                        <p className="text-gray-600 text-lg">
                            Manage your organization&apos;s workforce and
                            employee information
                        </p>
                    </div>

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
                        className="shadow-xl"
                    />

                    <FormDialog
                        open={isDialogOpen}
                        onOpenChange={setIsDialogOpen}
                        title={
                            editingEmployee
                                ? "Edit Employee"
                                : "Add New Employee"
                        }
                        description={
                            editingEmployee
                                ? "Update the employee information below"
                                : "Add a new employee to your organization"
                        }
                        onSubmit={handleSubmit(onSubmit)}
                        onCancel={() => {
                            setIsDialogOpen(false);
                            setEditingEmployee(null);
                            reset();
                        }}
                        submitLabel={
                            editingEmployee
                                ? "Update Employee"
                                : "Create Employee"
                        }
                        isLoading={
                            createMutation.isLoading || updateMutation.isLoading
                        }
                        isEdit={!!editingEmployee}
                        size="lg"
                    >
                        <div className="grid gap-6">
                            <FormSection
                                title="Personal Information"
                                description="Basic personal details of the employee"
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        label="Full Name"
                                        name="name"
                                        type="text"
                                        placeholder="Enter full name"
                                        register={register}
                                        error={errors.name}
                                        icon={User}
                                        required
                                    />
                                    <FormField
                                        label="Email Address"
                                        name="email"
                                        type="email"
                                        placeholder="Enter email address"
                                        register={register}
                                        error={errors.email}
                                        icon={Mail}
                                    />
                                    <FormField
                                        label="Mobile Number"
                                        name="mobile"
                                        type="tel"
                                        placeholder="Enter mobile number"
                                        register={register}
                                        error={errors.mobile}
                                        icon={Phone}
                                    />
                                    <FormField
                                        label="Alternative Contact"
                                        name="contact"
                                        type="tel"
                                        placeholder="Enter alternative contact"
                                        register={register}
                                        error={errors.contact}
                                        icon={Phone}
                                    />
                                    <FormField
                                        label="Date of Birth"
                                        name="dob"
                                        type="date"
                                        register={register}
                                        error={errors.dob}
                                        icon={Calendar}
                                    />
                                    <FormField
                                        label="Guardian Name"
                                        name="guardianName"
                                        type="text"
                                        placeholder="Enter guardian name"
                                        register={register}
                                        error={errors.guardianName}
                                        icon={User}
                                    />
                                </div>
                            </FormSection>

                            <FormSection
                                title="Contact Information"
                                description="Address and postal details"
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <FormField
                                            label="Address"
                                            name="address"
                                            type="textarea"
                                            placeholder="Enter complete address"
                                            register={register}
                                            error={errors.address}
                                            icon={MapPin}
                                        />
                                    </div>
                                    <FormField
                                        label="Postal Code"
                                        name="postalCode"
                                        type="text"
                                        placeholder="Enter postal code"
                                        register={register}
                                        error={errors.postalCode}
                                        icon={MapPin}
                                    />
                                    <FormField
                                        label="References"
                                        name="references"
                                        type="text"
                                        placeholder="Enter references"
                                        register={register}
                                        error={errors.references}
                                        icon={Users}
                                    />
                                </div>
                            </FormSection>

                            <FormSection
                                title="Professional Information"
                                description="Work-related details and department assignment"
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        label="Department"
                                        name="departmentId"
                                        type="select"
                                        placeholder="Select Department"
                                        control={control} // 🆕 use control
                                        error={errors.departmentId}
                                        icon={Building2}
                                        options={departmentOptions}
                                        required
                                    />

                                    <FormField
                                        label="Position/Post"
                                        name="post"
                                        type="text"
                                        placeholder="Enter job position"
                                        register={register}
                                        error={errors.post}
                                        icon={Briefcase}
                                    />
                                    <FormField
                                        label="Date of Joining"
                                        name="doj"
                                        type="date"
                                        register={register}
                                        error={errors.doj}
                                        icon={Calendar}
                                    />
                                    <FormField
                                        label="Qualification"
                                        name="qualification"
                                        type="text"
                                        placeholder="Enter educational qualification"
                                        register={register}
                                        error={errors.qualification}
                                        icon={GraduationCap}
                                    />
                                    <div className="sm:col-span-2">
                                        <FormField
                                            label="Skills"
                                            name="skills"
                                            type="textarea"
                                            placeholder="Enter skills and expertise"
                                            register={register}
                                            error={errors.skills}
                                            icon={Badge}
                                        />
                                    </div>
                                </div>
                            </FormSection>

                            <FormSection
                                title="Documents & ID Proofs"
                                description="Upload required documents and identification"
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <FormField
                                        label="Aadhaar Number"
                                        name="aadhar"
                                        type="text"
                                        placeholder="Enter Aadhaar number"
                                        register={register}
                                        error={errors.aadhar}
                                        icon={CreditCard}
                                    />
                                    <FormField
                                        label="PAN Number"
                                        name="pan"
                                        type="text"
                                        placeholder="Enter PAN number"
                                        register={register}
                                        error={errors.pan}
                                        icon={CreditCard}
                                    />
                                    <div className="space-y-2">
                                        <FileUpload
                                            label="Profile Picture"
                                            accept="image/*"
                                            onChange={(file) =>
                                                handleFileUpload(
                                                    file,
                                                    "avatarUrl"
                                                )
                                            }
                                            icon={Upload}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <FileUpload
                                            label="Aadhaar Card"
                                            accept=".pdf,.jpg,.jpeg,.png"
                                            onChange={(file) =>
                                                handleFileUpload(
                                                    file,
                                                    "aadharFileUrl"
                                                )
                                            }
                                            icon={Upload}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <FileUpload
                                            label="PAN Card"
                                            accept=".pdf,.jpg,.jpeg,.png"
                                            onChange={(file) =>
                                                handleFileUpload(
                                                    file,
                                                    "panFileUrl"
                                                )
                                            }
                                            icon={Upload}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <FormField
                                            label="Other Documents"
                                            icon={Upload}
                                        >
                                            <div className="space-y-2">
                                                <FileUpload
                                                    label="Upload Additional Document"
                                                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                                                    onChange={
                                                        handleOtherFileUpload
                                                    }
                                                />
                                                {otherFiles.map(
                                                    (file, index) => (
                                                        <div
                                                            key={index}
                                                            className="flex items-center gap-2 bg-white p-2 rounded-md shadow-sm"
                                                        >
                                                            <input
                                                                type="text"
                                                                placeholder="Document description"
                                                                className="w-full rounded-md border-gray-300 focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                                                                value={
                                                                    file.description
                                                                }
                                                                onChange={(
                                                                    e
                                                                ) => {
                                                                    const newFiles =
                                                                        [
                                                                            ...otherFiles,
                                                                        ];
                                                                    newFiles[
                                                                        index
                                                                    ].description =
                                                                        e.target.value;
                                                                    setOtherFiles(
                                                                        newFiles
                                                                    );
                                                                }}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="text-red-500 hover:text-red-700 transition-colors"
                                                                onClick={() => {
                                                                    setOtherFiles(
                                                                        (
                                                                            files
                                                                        ) =>
                                                                            files.filter(
                                                                                (
                                                                                    _,
                                                                                    i
                                                                                ) =>
                                                                                    i !==
                                                                                    index
                                                                            )
                                                                    );
                                                                }}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        </FormField>
                                    </div>
                                </div>
                            </FormSection>
                        </div>
                    </FormDialog>

                    <ConfirmDialog
                        open={deleteDialogOpen}
                        onOpenChange={setDeleteDialogOpen}
                        title="Delete Employee"
                        description={
                            employeeToDelete
                                ? `Are you sure you want to delete "${employeeToDelete.name}"? This action cannot be undone and will remove all associated data including cheque assignments.`
                                : "Are you sure you want to delete this employee?"
                        }
                        onConfirm={confirmDelete}
                        onCancel={() => {
                            setDeleteDialogOpen(false);
                            setEmployeeToDelete(null);
                        }}
                        confirmLabel="Delete Employee"
                        cancelLabel="Cancel"
                        isLoading={deleteMutation.isLoading}
                        variant="destructive"
                        icon={Trash2}
                    />
                </div>
            </div>
        </ProtectedPage>
    );
}
