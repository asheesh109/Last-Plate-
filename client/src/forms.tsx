import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  categories,
  diets,
  donation,
  profile,
  type Item,
  type User,
} from "../../shared/contracts";
import { local, useWrite, toast } from "./api";
import { useState } from "react";
function Locate({ set }: { set: (a: number, b: number) => void }) {
  const [error, show] = useState("");
  return (
    <div>
      <button
        type="button"
        className="outline"
        onClick={() => {
          if (!navigator.geolocation) {
            show("Enter coordinates manually");
            return;
          }
          navigator.geolocation.getCurrentPosition(
            (p) => {
              show("");
              set(p.coords.latitude, p.coords.longitude);
            },
            () => show("Location unavailable. Enter coordinates manually."),
          );
        }}
      >
        Use my location
      </button>
      <em role="alert">{error}</em>
    </div>
  );
}
export function Onboard({ user }: { user: User }) {
  const ngo = user.role === "ngo",
    nav = useNavigate();
  const save = useWrite("/organizations", () => nav("/dashboard"));
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profile),
    defaultValues: { capacity: 100, radius: 20, preferences: [...categories] },
  });
  return (
    <section className="formpage">
      <div className="kicker">{ngo ? "Rescue organization" : "Food donor"}</div>
      <h1>Set up your profile</h1>
      <p>
        {ngo
          ? "An administrator will review your profile before you can discover or reserve food."
          : "Your kitchen location will be the starting point for new listings."}
      </p>
      <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))}>
        <label>
          Organization name
          <input {...register("name")} />
          <em>{errors.name?.message}</em>
        </label>
        <label>
          Locality
          <input {...register("area")} />
          <em>{errors.area?.message}</em>
        </label>
        <Locate
          set={(lat, lng) => {
            setValue("lat", lat);
            setValue("lng", lng);
          }}
        />
        <div className="pair">
          {(["lat", "lng"] as const).map((k) => (
            <label key={k}>
              {k === "lat" ? "Latitude" : "Longitude"}
              <input
                type="number"
                step="any"
                {...register(k, { valueAsNumber: true })}
              />
              <em>{errors[k]?.message}</em>
            </label>
          ))}
        </div>
        {ngo && (
          <>
            <div className="pair">
              <label>
                Capacity per pickup (servings)
                <input
                  type="number"
                  {...register("capacity", { valueAsNumber: true })}
                />
                <em>{errors.capacity?.message}</em>
              </label>
              <label>
                Collection radius (km)
                <input
                  type="number"
                  {...register("radius", { valueAsNumber: true })}
                />
                <em>{errors.radius?.message}</em>
              </label>
            </div>
            <fieldset>
              <legend>Accepted categories</legend>
              {categories.map((v) => (
                <label key={v} className="option">
                  <input
                    type="checkbox"
                    value={v}
                    {...register("preferences")}
                  />
                  {v}
                </label>
              ))}
              <em>{errors.preferences?.message}</em>
            </fieldset>
          </>
        )}
        <em role="alert">{save.error?.message}</em>
        <button className="primary" disabled={save.isPending}>
          {ngo ? "Submit for review" : "Save profile"}
        </button>
      </form>
    </section>
  );
}
export function NewDonation({ user }: { user: User }) {
  const nav = useNavigate(),
    p = user.profile!;
  const save = useWrite<Item>("/donations", (d) => {
    toast("Donation published");
    nav("/donations/" + d._id);
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm({
    resolver: zodResolver(donation),
    defaultValues: {
      area: p.area,
      lat: p.lat,
      lng: p.lng,
      category: categories[0],
      diet: diets[0],
    },
  });
  const fields = {
    title: "Donation title",
    description: "Food description",
    handling: "Handling history",
    storage: "Storage conditions",
    packaging: "Packaging condition",
    allergens: "Known allergens or unknown",
    area: "Pickup locality",
    instructions: "Pickup instructions",
  };
  function field(k: keyof typeof fields) {
    return (
      <label key={k}>
        {fields[k]}
        <input {...register(k)} />
        <em role="alert">{errors[k]?.message}</em>
      </label>
    );
  }
  function time(k: "prepared" | "deadline") {
    return (
      <label>
        {k === "prepared" ? "Prepared at" : "Pickup deadline"}
        <input
          type="datetime-local"
          max={k === "prepared" ? local(new Date().toISOString()) : undefined}
          {...register(k, {
            setValueAs: (v) => (v ? new Date(v).toISOString() : ""),
          })}
        />
        <em>{errors[k]?.message}</em>
      </label>
    );
  }
  return (
    <section className="formpage">
      <div className="kicker">Donor workspace</div>
      <h1>List surplus food</h1>
      <p>
        Use fictional details for this demonstration. Times are local to your
        device.
      </p>
      <form noValidate onSubmit={handleSubmit((d) => save.mutate(d))}>
        {field("title")}
        {field("description")}
        <div className="pair">
          <label>
            Category
            <select {...register("category")}>
              {categories.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Food type
            <select {...register("diet")}>
              {diets.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Estimated servings
          <input
            type="number"
            {...register("servings", { valueAsNumber: true })}
          />
          <em>{errors.servings?.message}</em>
        </label>
        <h2>Food handling</h2>
        <div className="pair">
          {time("prepared")}
          {time("deadline")}
        </div>
        {field("handling")}
        {field("storage")}
        {field("packaging")}
        {field("allergens")}
        <h2>Pickup point</h2>
        <small>
          Only your assigned team and administrators can see exact coordinates
          and instructions. Keep personal details out of other fields.
        </small>
        {field("area")}
        <Locate
          set={(lat, lng) => {
            setValue("lat", lat);
            setValue("lng", lng);
          }}
        />
        <div className="pair">
          {(["lat", "lng"] as const).map((k) => (
            <label key={k}>
              {k === "lat" ? "Latitude" : "Longitude"}
              <input
                type="number"
                step="any"
                {...register(k, { valueAsNumber: true })}
              />
              <em>{errors[k]?.message}</em>
            </label>
          ))}
        </div>
        {field("instructions")}
        <em role="alert">{save.error?.message}</em>
        <button className="primary" disabled={save.isPending}>
          Publish donation
        </button>
      </form>
    </section>
  );
}
