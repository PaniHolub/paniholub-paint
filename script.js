
"use strict";

// ==========================================
// PANIHOLUB PAINT
// ==========================================

const $ = id => document.getElementById(id);

const container = $("canvas-container");
const colorInput = $("color");
const sizeInput = $("size");

const layersList = $("layers-list");
const opacityInput = $("layer-opacity");
const opacityValue = $("opacity-value");

const WIDTH = 2000;
const HEIGHT = 1400;
const MAX_HISTORY = 10;

if (
    !container || !colorInput || !sizeInput ||
    !layersList || !opacityInput || !opacityValue
) {
    throw new Error("Не знайдено необхідні елементи редактора!");
}

// ==========================================
// ЗМІННІ
// ==========================================

let color = colorInput.value;
let brushSize = Number(sizeInput.value);

let tool = "brush";
let drawing = false;
let drawingLayer = null;
let pointerId = null;

let layers = [];
let activeLayer = 0;
let history = [];

let opacityHistorySaved = false;

// ==========================================
// СТВОРЕННЯ ШАРУ
// ==========================================

function createLayer(name, existingCanvas = null) {

    const canvas = existingCanvas ||
        document.createElement("canvas");

    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.className = "paint-layer";

    const ctx = canvas.getContext("2d", {
        willReadFrequently: true
    });

    container.appendChild(canvas);

    return {
        name,
        canvas,
        ctx,
        opacity: 100,
        visible: true
    };
}

// ==========================================
// ПОЧАТКОВІ ШАРИ
// ==========================================

// Використовуємо canvas, який уже є в HTML.

const firstCanvas = $("initial-canvas");

layers.push(createLayer("Шар 1", firstCanvas));

for (let i = 2; i <= 4; i++) {
    layers.push(createLayer("Шар " + i));
}

updateLayers();

// ==========================================
// АКТИВНИЙ ШАР
// ==========================================

function getLayer() {
    return layers[activeLayer] || null;
}

// ==========================================
// КООРДИНАТИ
// ==========================================

function getPosition(e) {

    const rect = container.getBoundingClientRect();

    return {
        x: Math.max(0, Math.min(
            WIDTH - 1,
            Math.floor((e.clientX - rect.left) * WIDTH / rect.width)
        )),

        y: Math.max(0, Math.min(
            HEIGHT - 1,
            Math.floor((e.clientY - rect.top) * HEIGHT / rect.height)
        ))
    };
}

// ==========================================
// ІСТОРІЯ
// ==========================================

function saveHistory() {

    const snapshot = {
        activeLayer,

        layers: layers.map(layer => ({
            name: layer.name,
            image: layer.ctx.getImageData(
                0, 0, WIDTH, HEIGHT
            ),
            opacity: layer.opacity,
            visible: layer.visible
        }))
    };

    history.push(snapshot);

    if (history.length > MAX_HISTORY) {
        history.shift();
    }
}

// ==========================================
// СКАСУВАННЯ
// ==========================================

function undo() {

    if (!history.length) return;

    stopDrawing();

    const previous = history.pop();

    layers.forEach(layer => layer.canvas.remove());

    layers = previous.layers.map(data => {

        const layer = createLayer(data.name);

        layer.ctx.putImageData(data.image, 0, 0);
        layer.opacity = data.opacity;
        layer.visible = data.visible;

        return layer;
    });

    activeLayer = Math.max(
        0,
        Math.min(previous.activeLayer, layers.length - 1)
    );

    updateLayers();
}

$("undo").addEventListener("click", undo);

// ==========================================
// ВИБІР ІНСТРУМЕНТА
// ==========================================

function selectTool(selectedTool) {

    stopDrawing();

    tool = selectedTool;

    document.querySelectorAll(".tool").forEach(button => {
        button.classList.remove("active");
    });

    const ids = {
        brush: "brush-tool",
        eraser: "eraser",
        bucket: "bucket-tool"
    };

    $(ids[selectedTool]).classList.add("active");

    container.style.cursor =
        selectedTool === "bucket" ? "cell" : "crosshair";
}

$("brush-tool").addEventListener(
    "click", () => selectTool("brush")
);

$("eraser").addEventListener(
    "click", () => selectTool("eraser")
);

$("bucket-tool").addEventListener(
    "click", () => selectTool("bucket")
);

// ==========================================
// КОЛІР І РОЗМІР
// ==========================================

colorInput.addEventListener("input", e => {
    color = e.target.value;
});

sizeInput.addEventListener("input", e => {
    brushSize = Number(e.target.value);
});

// ==========================================
// ПОЧАТОК МАЛЮВАННЯ
// ==========================================

function startDrawing(e) {

    if (drawing) return;

    if (e.button !== undefined && e.button !== 0) return;

    const layer = getLayer();

    if (!layer || !layer.visible) return;

    const pos = getPosition(e);

    if (tool === "bucket") {
        bucketFill(pos.x, pos.y);
        return;
    }

    saveHistory();

    drawing = true;
    drawingLayer = layer;
    pointerId = e.pointerId;

    try {
        container.setPointerCapture(e.pointerId);
    } catch (error) {
        console.warn(error);
    }

    const ctx = layer.ctx;

    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);

    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.globalCompositeOperation =
        tool === "eraser"
            ? "destination-out"
            : "source-over";

    ctx.strokeStyle = color;

    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    ctx.globalCompositeOperation = "source-over";
}

// ==========================================
// ПРОДОВЖЕННЯ МАЛЮВАННЯ
// ==========================================

function moveDrawing(e) {

    if (!drawing || !drawingLayer) return;
    if (e.pointerId !== pointerId) return;

    const pos = getPosition(e);
    const ctx = drawingLayer.ctx;

    ctx.lineTo(pos.x, pos.y);

    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.globalCompositeOperation =
        tool === "eraser"
            ? "destination-out"
            : "source-over";

    ctx.strokeStyle = color;
    ctx.stroke();

    ctx.globalCompositeOperation = "source-over";
}

// ==========================================
// ЗАВЕРШЕННЯ МАЛЮВАННЯ
// ==========================================

function stopDrawing(e) {

    if (!drawing) return;

    if (
        e &&
        e.pointerId !== undefined &&
        e.pointerId !== pointerId
    ) return;

    if (drawingLayer) {
        drawingLayer.ctx.closePath();
        drawingLayer.ctx.globalCompositeOperation = "source-over";
    }

    drawing = false;
    drawingLayer = null;
    pointerId = null;
}

// ==========================================
// ПОДІЇ ПОЛОТНА
// ==========================================

container.addEventListener("pointerdown", e => {
    e.preventDefault();
    startDrawing(e);
});

container.addEventListener("pointermove", e => {
    if (drawing) {
        e.preventDefault();
        moveDrawing(e);
    }
});

container.addEventListener("pointerup", stopDrawing);
container.addEventListener("pointercancel", stopDrawing);
container.addEventListener("lostpointercapture", stopDrawing);

// ==========================================
// ЗАЛИВКА
// ==========================================

function bucketFill(x, y) {

    const layer = getLayer();

    if (!layer || !layer.visible) return;

    // Об'єднуємо видимі шари для пошуку меж.

    const merged = document.createElement("canvas");

    merged.width = WIDTH;
    merged.height = HEIGHT;

    const mergedCtx = merged.getContext("2d", {
        willReadFrequently: true
    });

    layers.forEach(item => {

        if (!item.visible) return;

        mergedCtx.globalAlpha = item.opacity / 100;
        mergedCtx.drawImage(item.canvas, 0, 0);
    });

    mergedCtx.globalAlpha = 1;

    const mergedData = mergedCtx.getImageData(
        0, 0, WIDTH, HEIGHT
    );

    const layerData = layer.ctx.getImageData(
        0, 0, WIDTH, HEIGHT
    );

    const pixels = mergedData.data;
    const output = layerData.data;

    const start = (y * WIDTH + x) * 4;

    const target = [
        pixels[start],
        pixels[start + 1],
        pixels[start + 2],
        pixels[start + 3]
    ];

    // Колір заливки.

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = 1;
    colorCanvas.height = 1;

    const colorCtx = colorCanvas.getContext("2d");

    colorCtx.fillStyle = color;
    colorCtx.fillRect(0, 0, 1, 1);

    const fill = colorCtx.getImageData(0, 0, 1, 1).data;

    // Якщо колір той самий — нічого не робимо.

    if (
        target[0] === fill[0] &&
        target[1] === fill[1] &&
        target[2] === fill[2] &&
        target[3] === fill[3]
    ) return;

    const total = WIDTH * HEIGHT;
    const tolerance = 20;

    const visited = new Uint8Array(total);
    const stack = new Uint32Array(total);
    const filled = new Uint32Array(total);

    let stackSize = 0;
    let filledCount = 0;

    const startIndex = y * WIDTH + x;

    stack[stackSize++] = startIndex;
    visited[startIndex] = 1;

    function matches(index) {

        const i = index * 4;

        return (
            Math.abs(pixels[i] - target[0]) <= tolerance &&
            Math.abs(pixels[i + 1] - target[1]) <= tolerance &&
            Math.abs(pixels[i + 2] - target[2]) <= tolerance &&
            Math.abs(pixels[i + 3] - target[3]) <= tolerance
        );
    }

    while (stackSize > 0) {

        const index = stack[--stackSize];

        filled[filledCount++] = index;

        const px = index % WIDTH;
        const py = Math.floor(index / WIDTH);

        const neighbors = [];

        if (px > 0) neighbors.push(index - 1);
        if (px < WIDTH - 1) neighbors.push(index + 1);
        if (py > 0) neighbors.push(index - WIDTH);
        if (py < HEIGHT - 1) neighbors.push(index + WIDTH);

        for (const next of neighbors) {

            if (visited[next]) continue;

            visited[next] = 1;

            if (matches(next)) {
                stack[stackSize++] = next;
            }
        }
    }

    if (!filledCount) return;

    // Зберігаємо стан ДО заливки.

    saveHistory();

    // Застосовуємо заливку.

    for (let n = 0; n < filledCount; n++) {

        const i = filled[n] * 4;

        output[i] = fill[0];
        output[i + 1] = fill[1];
        output[i + 2] = fill[2];
        output[i + 3] = fill[3];
    }

    layer.ctx.putImageData(layerData, 0, 0);
}

// ==========================================
// ОНОВЛЕННЯ ШАРІВ
// ==========================================

function updateLayers() {

    layersList.innerHTML = "";

    layers.forEach((layer, index) => {

        layer.canvas.style.display =
            layer.visible ? "block" : "none";

        layer.canvas.style.opacity = layer.opacity / 100;
        layer.canvas.style.zIndex = index;

        const item = document.createElement("div");
        item.className = "layer-item";

        if (index === activeLayer) {
            item.classList.add("active");
        }

        const name = document.createElement("span");
        name.textContent = layer.name;

        const visibility = document.createElement("button");

        visibility.type = "button";
        visibility.textContent = layer.visible ? "👁" : "🚫";
        visibility.title = layer.visible
            ? "Приховати шар"
            : "Показати шар";

        visibility.addEventListener("click", e => {

            e.stopPropagation();

            saveHistory();

            layer.visible = !layer.visible;

            updateLayers();
        });

        item.appendChild(name);
        item.appendChild(visibility);

        item.addEventListener("click", () => {

            activeLayer = index;

            updateLayers();
        });

        layersList.appendChild(item);
    });

    const selected = getLayer();

    if (selected) {

        opacityInput.value = selected.opacity;
        opacityValue.textContent = selected.opacity + "%";
    }
}

// ==========================================
// ДОДАТИ ШАР
// ==========================================

$("add-layer").addEventListener("click", () => {

    saveHistory();

    const layer = createLayer(
        "Шар " + (layers.length + 1)
    );

    layers.push(layer);

    activeLayer = layers.length - 1;

    updateLayers();
});

// ==========================================
// ВИДАЛИТИ ШАР
// ==========================================

$("delete-layer").addEventListener("click", () => {

    if (layers.length <= 1) {
        alert("Потрібен хоча б один шар!");
        return;
    }

    saveHistory();

    layers[activeLayer].canvas.remove();
    layers.splice(activeLayer, 1);

    activeLayer = Math.max(0, activeLayer - 1);

    updateLayers();
});

// ==========================================
// ПРОЗОРІСТЬ
// ==========================================

opacityInput.addEventListener("pointerdown", () => {

    if (!opacityHistorySaved) {
        saveHistory();
        opacityHistorySaved = true;
    }
});

opacityInput.addEventListener("keydown", () => {

    if (!opacityHistorySaved) {
        saveHistory();
        opacityHistorySaved = true;
    }
});

function finishOpacityChange() {
    opacityHistorySaved = false;
}

opacityInput.addEventListener("pointerup", finishOpacityChange);
opacityInput.addEventListener("pointercancel", finishOpacityChange);
opacityInput.addEventListener("change", finishOpacityChange);
opacityInput.addEventListener("blur", finishOpacityChange);

opacityInput.addEventListener("input", e => {

    const layer = getLayer();

    if (!layer) return;

    layer.opacity = Number(e.target.value);

    layer.canvas.style.opacity = layer.opacity / 100;

    opacityValue.textContent = layer.opacity + "%";
});

// ==========================================
// ОЧИСТИТИ ШАР
// ==========================================

$("clear").addEventListener("click", () => {

    const layer = getLayer();

    if (!layer) return;

    saveHistory();

    layer.ctx.clearRect(0, 0, WIDTH, HEIGHT);
});

// ==========================================
// ЗБЕРЕГТИ PNG
// ==========================================

$("save").addEventListener("click", () => {

    const output = document.createElement("canvas");

    output.width = WIDTH;
    output.height = HEIGHT;

    const ctx = output.getContext("2d");

    layers.forEach(layer => {

        if (!layer.visible) return;

        ctx.globalAlpha = layer.opacity / 100;
        ctx.drawImage(layer.canvas, 0, 0);
    });

    ctx.globalAlpha = 1;

    const link = document.createElement("a");

    link.download = "paniholub-paint.png";
    link.href = output.toDataURL("image/png");

    link.click();
});

// ==========================================
// ВІДКРИТИ ЗОБРАЖЕННЯ
// ==========================================

$("upload").addEventListener("change", e => {

    const file = e.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Оберіть файл зображення!");
        e.target.value = "";
        return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {

        const layer = getLayer();

        if (!layer) {
            URL.revokeObjectURL(url);
            return;
        }

        saveHistory();

        layer.ctx.clearRect(0, 0, WIDTH, HEIGHT);

        const scale = Math.min(
            WIDTH / img.width,
            HEIGHT / img.height
        );

        const width = img.width * scale;
        const height = img.height * scale;

        layer.ctx.drawImage(
            img,
            (WIDTH - width) / 2,
            (HEIGHT - height) / 2,
            width,
            height
        );

        URL.revokeObjectURL(url);
    };

    img.onerror = () => {

        URL.revokeObjectURL(url);

        alert("Не вдалося відкрити зображення!");
    };

    img.src = url;

    e.target.value = "";
});

// ==========================================
// ЗАПУСК
// ==========================================

selectTool("brush");

console.log("PANIHOLUB PAINT успішно запущено!");
