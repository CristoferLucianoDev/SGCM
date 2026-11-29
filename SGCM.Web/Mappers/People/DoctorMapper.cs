using SGCM.Data.Application.People.Commands.CompleteDoctorProfile;
using SGCM.Data.Application.People.Commands.UpdateDoctorProfile;
using SGCM.Data.Application.People.Queries.GetDoctorProfile;
using SGCM.Data.Application.People.Queries.GetMyDoctorProfile;
using SGCM.Web.Contracts.People;

namespace SGCM.Web.Mappers.People;

public static class DoctorMapper
{
    public static CompleteDoctorProfileCommand ToCommand(
        this CompleteDoctorProfileRequest request, string? deviceName, string? ipAddress) =>
        new(request.FirstName, request.LastName, request.LicenseNumber, request.PhoneNumber, request.ProvinceId,
            request.MunicipalityId, request.AddressLine, request.ConsultationFee, request.YearsOfExperience,
            request.Biography, request.SpecialtyIds, deviceName, ipAddress);

    public static UpdateDoctorProfileCommand ToCommand(this UpdateDoctorProfileRequest request) =>
        new(request.PhoneNumber, request.ProvinceId, request.MunicipalityId, request.AddressLine,
            request.ConsultationFee, request.YearsOfExperience, request.Biography);

    public static DoctorPublicProfileResponse ToResponse(this DoctorPublicProfileDto profile) =>
        new(profile.Id, profile.FullName, profile.Specialties.Select(ToReference).ToArray(),
            ToReference(profile.Province), ToReference(profile.Municipality), profile.AddressLine,
            profile.ConsultationFee, profile.YearsOfExperience, profile.Biography);

    public static DoctorAdminProfileResponse ToResponse(this DoctorAdminProfileDto profile) =>
        new(profile.Profile.ToResponse(), profile.PhoneNumber, profile.LicenseNumber);

    public static MyDoctorProfileResponse ToResponse(this MyDoctorProfileDto profile) =>
        new(profile.Email, profile.FirstName, profile.LastName, profile.LicenseNumber, profile.PhoneNumber,
            new MyDoctorProfileResponse.MyDoctorProfileCatalogItem(profile.Province.Id, profile.Province.Name),
            new MyDoctorProfileResponse.MyDoctorProfileCatalogItem(profile.Municipality.Id, profile.Municipality.Name),
            profile.AddressLine, profile.ConsultationFee, profile.YearsOfExperience, profile.Biography,
            profile.Specialties
                .Select(item => new MyDoctorProfileResponse.MyDoctorProfileSpecialty(item.Id, item.Name, item.IsActive))
                .ToArray());

    private static DoctorPublicProfileResponse.Reference ToReference(DoctorPublicProfileDto.Reference reference) =>
        new(reference.Id, reference.Name);
}
