"use server";
import { serverFetch } from "@/lib/serverFetch";
import { TFleetManager } from "@/types/fleet-manager.type";
import { catchAsync } from "@/utils/catchAsync";

export const registerFleetAndSendOTPReq = async (payload: {
    email: string;
    password: string;
    role: string;
    terms?: boolean;
}) => {
    delete payload.terms;

    return catchAsync(async () => {
        return await serverFetch.post("/auth/register", {
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });
    });
};

export const updateFleetInformation = async (
    id: string,
    payload: Partial<TFleetManager>,
) => {
    return catchAsync(async () => {
        return await serverFetch.patch(`/fleet-managers/${id}`, {
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });
    });
};

export const uploadImagesReq = async (images: File[]) => {
    try {
        const formData = new FormData();

        images.forEach((image) => {
            formData.append("files", image);
        });

        const res = await serverFetch.post("/uploads", {
            body: formData,
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.message || "Failed to upload images");
        }

        const result = await res.json();
        return result;
    } catch (err) {
        console.log("Upload images error:", err);
        return {
            error: err,
            success: false
        }
    }
};

// export const uploadDocumentsReq = async (
//     id: string,
//     key: string,
//     file: Blob
// ) => {
//     try {
//         const formData = new FormData();
//         formData.append("file", file);
//         formData.append("data", JSON.stringify({ docImageTitle: key }));

//         const res = await serverFetch.patch(`/fleet-managers/${id}/docImage`, {
//             body: formData,
//         });

//         if (!res.ok) {
//             const errorData = await res.json().catch(() => ({}));
//             throw new Error(errorData.message || "Failed to upload documents");
//         }

//         const result = await res.json();

//         return result;
//     } catch (err) {
//         console.log("Server fetch error:", err);
//         return false;
//     }
// };

export const submitForApprovalReq = async (id: string) => {
    return catchAsync(async () => {
        return await serverFetch.patch(`/auth/${id}/submitForApproval`);
    });
};

export const updateFleetDocumentsReq = async (
    id: string,
    data: { docImageTitle: string; docImageUrls: string[] }
) => {
    console.log("Updating fleet documents with data:", data);
    try {
        const res = await serverFetch.patch(`/fleet-managers/${id}/docImage`, {
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        });
        console.log("Update fleet documents response:", res);
        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(
                errorData.message || "Failed to update fleet documents"
            );
        }

        const result = await res.json();
        return result;
    } catch (err) {
        console.log("Update fleet documents error:", err);
        return {
            error: err,
            success: false
        }
    }
};

export const deleteFleetDocumentReq = async (
    id: string,
    data: { docImageTitle: string; imageUrl: string }
) => {
    try {
        const res = await serverFetch.delete(`/fleet-managers/${id}/docImage`, {
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(
                errorData.message || "Failed to delete fleet document"
            );
        }

        const result = await res.json();
        return result;
    } catch (err) {
        console.log("Delete fleet document error:", err);
        return {
            error: err,
            success: false
        }
    }
};

/**
 * The fleet manager finished the changes the admin allowed: closes the open
 * correction request and locks the profile again. No body.
 * Postman: Deligo Server > Corrections Request > 5. Confirm Corrections
 */
export const confirmCorrectionsReq = async (id: string) => {
    return catchAsync(async () => {
        return await serverFetch.patch(`/auth/${id}/confirm-corrections`);
    });
};
