import os
import shutil
from fastapi import UploadFile, HTTPException, status

class StorageService:
    UPLOAD_DIR = os.path.join("uploads", "resumes")
    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
    ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx"}

    @classmethod
    def initialize(cls):
        os.makedirs(cls.UPLOAD_DIR, exist_ok=True)

    @classmethod
    def validate_file(cls, file: UploadFile) -> None:
        if not file.filename:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty file")
        
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in cls.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail=f"Unsupported extension. Allowed: {', '.join(cls.ALLOWED_EXTENSIONS)}"
            )

    @classmethod
    async def save_resume(cls, file: UploadFile, unique_filename: str) -> str:
        """
        Saves the file to local storage (Development).
        Can be extended to upload to AWS S3 or Cloudinary for Production.
        """
        cls.initialize()
        file_path = os.path.join(cls.UPLOAD_DIR, unique_filename)
        
        # Read file to check size and save
        content = await file.read()
        
        if len(content) == 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Corrupted file: File is empty.")
            
        if len(content) > cls.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail="Resume exceeds 10 MB."
            )
            
        try:
            with open(file_path, "wb") as buffer:
                buffer.write(content)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Storage unavailable: {str(e)}"
            )
            
        # Reset file cursor just in case it's read again
        await file.seek(0)
        
        return file_path
