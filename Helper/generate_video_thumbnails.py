from pathlib import Path
import cv2

videos_root = Path(r"D:\Univer\Diplom\LogopedApp\LogopedAppBack\ExerciseService\wwwroot\static\preparation\videos")
images_root = Path(r"D:\Univer\Diplom\LogopedApp\LogopedAppBack\ExerciseService\wwwroot\static\preparation\images")

video_extensions = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}
thumbnail_time_sec = 1.0
target_width = 640

images_root.mkdir(parents=True, exist_ok=True)

for video_path in videos_root.rglob("*"):
    if not video_path.is_file():
        continue

    if video_path.suffix.lower() not in video_extensions:
        continue

    relative_path = video_path.relative_to(videos_root)
    output_dir = images_root / relative_path.parent
    output_path = output_dir / f"{video_path.stem}.jpg"

    output_dir.mkdir(parents=True, exist_ok=True)

    cap = cv2.VideoCapture(str(video_path))

    if not cap.isOpened():
        print(f"Failed to open: {video_path}")
        continue

    fps = cap.get(cv2.CAP_PROP_FPS)

    if fps and fps > 0:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(fps * thumbnail_time_sec))

    success, frame = cap.read()

    if not success or frame is None:
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        success, frame = cap.read()

    cap.release()

    if not success or frame is None:
        print(f"Failed to read frame: {video_path}")
        continue

    height, width = frame.shape[:2]

    if width > target_width:
        ratio = target_width / width
        target_height = int(height * ratio)
        frame = cv2.resize(frame, (target_width, target_height), interpolation=cv2.INTER_AREA)

    saved = cv2.imwrite(str(output_path), frame)

    if saved:
        print(f"Created: {output_path}")
    else:
        print(f"Failed to save: {output_path}")