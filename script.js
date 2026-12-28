
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const colorInput = document.getElementById("color");
const sizeInput = document.getElementById("size");

let drawing = false;
let color = "#000000";
let brushSize = 5;
let erasing = false;

let history = [];

ctx.fillStyle = "#ffffff";
ctx.fillRect(0, 0, canvas.width, canvas.height);

function saveHistory() {
    history.push(ctx.getImageData(
        0, 0, canvas.width, canvas.height
    ));

    if (history.length > 30) {
        history.shift();
    }
}

function getPosition(e) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: (e.clientX - rect.left) * canvas.width / rect.width,
        y: (e.clientY - rect.top) * canvas.height / rect.height
    };
}

canvas.addEventListener("pointerdown", e => {
    drawing = true;
    canvas.setPointerCapture(e.pointerId);

    saveHistory();

    const pos = getPosition(e);

    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x, pos.y);

    ctx.strokeStyle = erasing ? "#ffffff" : color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
});

canvas.addEventListener("pointermove", e => {
    if (!drawing) return;

    const pos = getPosition(e);

    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = erasing ? "#ffffff" : color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
});

canvas.addEventListener("pointerup", () => {
    drawing = false;
});

canvas.addEventListener("pointercancel", () => {
    drawing = false;
});

colorInput.addEventListener("input", e => {
    color = e.target.value;
    erasing = false;
});

sizeInput.addEventListener("input", e => {
    brushSize = Number(e.target.value);
});

document.getElementById("eraser").addEventListener("click", () => {
    erasing = true;
});

document.getElementById("clear").addEventListener("click", () => {
    saveHistory();

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
});

document.getElementById("undo").addEventListener("click", () => {
    if (history.length === 0) return;

    const previous = history.pop();
    ctx.putImageData(previous, 0, 0);
});

document.getElementById("save").addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = "my-drawing.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
});

document.getElementById("upload").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
        saveHistory();

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const scale = Math.min(
            canvas.width / img.width,
            canvas.height / img.height
        );

        const width = img.width * scale;
        const height = img.height * scale;

        ctx.drawImage(
            img,
            (canvas.width - width) / 2,
            (canvas.height - height) / 2,
            width,
            height
        );

        URL.revokeObjectURL(url);
    };

    img.onerror = () => {
        URL.revokeObjectURL(url);
        alert("Cannot open this image!");
    };

    img.src = url;
    e.target.value = "";
});

